/** Exercise Rust scaffolds with the published Molecule client and Chromium. */
import assert from 'node:assert/strict'
import {
  createHash,
  createHmac,
  generateKeyPairSync,
  randomBytes,
  randomUUID,
  verify as verifySignature,
} from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createServer as createHttpServer } from 'node:http'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { constants as osConstants, tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { text as readText } from 'node:stream/consumers'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, URLSearchParams } from 'node:url'
import { stripVTControlCharacters } from 'node:util'

import { execa } from 'execa'

import { createPool } from '@molecule/api-database-postgresql'
import { createJWTAuthClient } from '@molecule/app-auth'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const verifier = fileURLToPath(import.meta.url)
const ocrImage = fileURLToPath(new URL('./fixtures/rust-ocr.png', import.meta.url))
const require = createRequire(import.meta.url)
const oauthProviders = [
  'google',
  'github',
  'gitlab',
  'microsoft',
  'discord',
  'facebook',
  'linkedin',
  'slack',
  'twitter',
]
const oauthExchangeProviders = ['google', 'github', 'gitlab', 'slack', 'twitter']
const socialOAuthScopes = {
  discord: 'identify email',
  facebook: 'email,public_profile',
  github: 'read:user user:email',
  gitlab: 'read_user',
  linkedin: 'openid profile email',
  twitter: 'users.read tweet.read',
}
const receiptPaymentProviders = ['apple', 'google']
const oauthRedirectPath = '/rust-oauth-callback'
const oauthClientId = (provider) => `rust-${provider}-scaffold-client`
const roomTypePath = '/room-types'

async function signingFixture(root, database, fullStack) {
  const settings = {
    JWT_PRIVATE_KEY: '',
    JWT_PUBLIC_KEY: '',
    JWT_KEYS_DIR: '',
    JWT_ALGORITHM: '',
    JWT_EXPIRES_TIME: database === 'postgresql' ? '1200' : '900',
    JWT_REFRESH_TIME: '',
    MOLECULE_TEST_JWT_ALGORITHM: 'HS256',
    MOLECULE_TEST_JWT_PUBLIC_KEY: '',
  }
  if (database !== 'postgresql') return settings

  const encoding = {
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }
  const { privateKey, publicKey } = fullStack
    ? generateKeyPairSync('ec', { namedCurve: 'secp521r1', ...encoding })
    : generateKeyPairSync('rsa', { modulusLength: 2048, ...encoding })
  settings.JWT_ALGORITHM = fullStack ? 'ES512' : 'RS384'
  settings.MOLECULE_TEST_JWT_ALGORITHM = settings.JWT_ALGORITHM
  settings.MOLECULE_TEST_JWT_PUBLIC_KEY = publicKey
  if (fullStack) {
    const directory = await mkdtemp(join(root, 'rust-jwt-'))
    const profile = join(directory, 'development')
    await mkdir(profile, { mode: 0o700 })
    await writeFile(join(profile, 'jwt_private_key.pem'), privateKey, { flag: 'wx', mode: 0o600 })
    await writeFile(join(profile, 'jwt_public_key.pem'), publicKey, { flag: 'wx', mode: 0o600 })
    settings.JWT_KEYS_DIR = directory
  } else {
    settings.JWT_PRIVATE_KEY = privateKey.replaceAll('\n', '\\n')
  }
  return settings
}

function verifySigningContract(token) {
  const expected = process.env.MOLECULE_TEST_JWT_ALGORITHM
  if (!expected) return
  const [header, payload, signature] = token.split('.')
  assert.equal(JSON.parse(Buffer.from(header, 'base64url').toString()).alg, expected)
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString())
  assert.equal(claims.exp - claims.iat, Number(process.env.JWT_EXPIRES_TIME))
  const publicKey = process.env.MOLECULE_TEST_JWT_PUBLIC_KEY
  if (publicKey) {
    const ec = expected === 'ES512'
    assert.ok(
      verifySignature(
        ec ? 'sha512' : 'RSA-SHA384',
        Buffer.from(`${header}.${payload}`),
        ec ? { key: publicKey, dsaEncoding: 'ieee-p1363' } : publicKey,
        Buffer.from(signature, 'base64url'),
      ),
      'The session signature must verify with the fixture public key.',
    )
  }
}

async function installMigrationFixture(api, fileAudit) {
  const table = `rust-migration-${randomUUID()}`
  const filename = `${table}.sql`
  const migration = join(api, 'migrations', filename)
  const test = join(api, 'tests', 'scaffold_migrations.rs')
  const verifyAudit = fileAudit
    ? `    {
        use molecule_api::audit::{AuditProvider, AuditQuery};
        use molecule_api_audit_providers::{FileAudit, FileOptions};
        let directory = std::env::var_os("MOLECULE_AUDIT_FILE_DIR").expect("scoped audit directory");
        let audit = FileAudit::new(FileOptions { directory: directory.into(), ..Default::default() }).unwrap();
        let records = audit.query(AuditQuery { actor: Some("${filename}".to_owned()), ..Default::default() }).await.unwrap();
        assert_eq!(records.total, 0);
    }`
    : `    let audit = db.query("SELECT COUNT(*) AS total FROM audit_log WHERE actor = $1",
        &[Parameter::Text("${filename}")]).await.unwrap();
    assert_eq!(audit.rows[0]["total"], Cell::Integer(0));`
  await Promise.all([
    mkdir(join(api, 'migrations'), { recursive: true }),
    mkdir(join(api, 'tests'), { recursive: true }),
  ])
  await Promise.all([
    writeFile(
      migration,
      `CREATE TABLE "${table}" (id UUID PRIMARY KEY DEFAULT gen_random_uuid());\nINSERT INTO "${table}" DEFAULT VALUES;\n`,
    ),
    writeFile(
      test,
      `use molecule_api::database::{Cell, Database, Parameter};
use molecule_api_sqlx::{FailureReporter, Postgres, Sqlite};

#[tokio::test]
async fn scaffold_applies_migrations_once_before_listening() {
    verify_migration(false).await;
}

#[tokio::test]
async fn scaffold_preserves_the_applied_migration_after_restart() {
    verify_migration(true).await;
}

async fn verify_migration(cleanup: bool) {
    let url = std::env::var("DATABASE_URL").expect("configure the isolated fixture database");
    let db: Box<dyn Database> = if url.starts_with("sqlite:") {
        Box::new(Sqlite::open(&url, FailureReporter::default()).await.unwrap())
    } else {
        Box::new(Postgres::open(&url, FailureReporter::default()).await.unwrap())
    };
    let table = db.query(r#"SELECT COUNT(*) AS total FROM "${table}""#, &[]).await.unwrap();
    assert_eq!(table.rows[0]["total"], Cell::Integer(1));
${verifyAudit}
    let ledger = db.query(r#"SELECT COUNT(*) AS total FROM "_molecule_migrations" WHERE "file" = $1"#,
        &[Parameter::Text("${filename}")]).await.unwrap();
    assert_eq!(ledger.rows[0]["total"], Cell::Integer(1));
    if cleanup {
        db.query(r#"DROP TABLE "${table}""#, &[]).await.unwrap();
        db.query(r#"DELETE FROM "_molecule_migrations" WHERE "file" = $1"#,
            &[Parameter::Text("${filename}")]).await.unwrap();
    }
    db.close().await;
}
`,
    ),
  ])
  const command = [
    'cargo',
    'test',
    '--manifest-path',
    join(api, 'Cargo.toml'),
    '--test',
    'scaffold_migrations',
  ]
  return {
    firstStart: [...command, 'scaffold_applies_migrations_once_before_listening', '--', '--exact'],
    afterRestart: [
      ...command,
      'scaffold_preserves_the_applied_migration_after_restart',
      '--',
      '--exact',
    ],
    cleanup: () => Promise.all([rm(migration), rm(test)]),
  }
}

if (process.argv[2] === '--scaffold') {
  await verifyScaffolds(process.argv.includes('--browser'))
} else if (process.argv[2] === '--browser-project') {
  await verifyBrowserProject(process.argv[3])
} else if (process.argv[2] === '--cache-ready') {
  await verifyCacheReadiness(process.argv[3])
} else {
  await verifyClient(process.argv[2], new Set(process.argv.slice(3)))
}

/** Find an unused loopback port to exercise the generated entry point. */
async function port() {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  )
  return port
}

/** Local OAuth fixture. Authorization codes and profiles belong to one synthetic flow. */
async function startOAuthFixture() {
  const secret = `rust-${randomUUID()}`
  const codes = new Map()
  const profiles = new Map()
  const privateEmails = new Map()
  const calls = { authorize: 0, token: 0, profile: 0, githubEmails: 0 }
  const json = (response, status, value) =>
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value))

  async function handle(request, response) {
    const url = new URL(request.url, 'http://127.0.0.1')
    const [, provider] = url.pathname.split('/')
    if (!oauthExchangeProviders.includes(provider)) return response.writeHead(404).end()
    if (request.method === 'GET' && url.pathname === `/${provider}/authorize`) {
      calls.authorize++
      const state = url.searchParams.get('state')
      const challenge = url.searchParams.get('code_challenge')
      const redirect = new URL(url.searchParams.get('redirect_uri'))
      assert.equal(url.searchParams.get('client_id'), oauthClientId(provider))
      assert.equal(url.searchParams.get('response_type'), provider === 'github' ? null : 'code')
      if (socialOAuthScopes[provider]) {
        assert.equal(url.searchParams.get('scope'), socialOAuthScopes[provider])
      }
      assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
      assert.match(state, /^[a-f0-9]{64}$/)
      assert.match(challenge, /^[\w-]{43}$/)
      assert.equal(redirect.protocol, 'http:')
      assert.equal(redirect.hostname, '127.0.0.1')
      assert.equal(redirect.pathname, oauthRedirectPath)
      assert.ok(!redirect.username && !redirect.password && !redirect.search && !redirect.hash)
      const code = `rust-${randomUUID()}`
      codes.set(code, { provider, challenge, redirect: redirect.href })
      redirect.searchParams.set('code', code)
      redirect.searchParams.set('state', state)
      response.writeHead(302, { location: redirect.href }).end()
    } else if (request.method === 'POST' && url.pathname === `/${provider}/token`) {
      calls.token++
      assert.equal(request.headers['content-type'], 'application/x-www-form-urlencoded')
      const form = new URLSearchParams(await readText(request))
      const code = form.get('code')
      const flow = codes.get(code)
      if (flow?.provider !== provider) return json(response, 400, { error: 'invalid_grant' })
      assert.equal(form.get('client_id'), oauthClientId(provider))
      if (provider === 'twitter') {
        const basic = Buffer.from(`${oauthClientId(provider)}:${secret}`).toString('base64')
        assert.ok(request.headers.authorization === `Basic ${basic}`)
        assert.equal(form.has('client_secret'), false)
      } else {
        assert.ok(form.get('client_secret') === secret)
      }
      assert.equal(form.get('grant_type'), 'authorization_code')
      assert.equal(form.get('redirect_uri'), flow.redirect)
      assert.equal(oauthChallenge(form.get('code_verifier')), flow.challenge)
      codes.delete(code)
      const token = `rust-${randomUUID()}`
      const authorization = `${provider}:Bearer ${token}`
      if (provider === 'github') {
        profiles.set(authorization, { id: `${code}-subject`, email: null, name: `${code}-name` })
        privateEmails.set(authorization, [
          { email: `${code}-unverified@example.test`, primary: true, verified: false },
          { email: `${code}@example.test`, primary: true, verified: true },
        ])
      } else if (provider === 'gitlab') {
        profiles.set(authorization, {
          id: `${code}-subject`,
          username: `${code}-user`,
          email: `${code}@example.test`,
          confirmed_at: '2025-01-01T00:00:00Z',
          name: `${code}-name`,
        })
      } else if (provider === 'twitter') {
        profiles.set(authorization, {
          data: {
            id: `${code}-subject`,
            username: `${code}-user`,
            email: `${code}@example.test`,
            name: `${code}-name`,
          },
        })
      } else {
        profiles.set(authorization, {
          sub: `${code}-subject`,
          email: `${code}@example.test`,
          email_verified: true,
          name: `${code}-name`,
        })
      }
      json(response, 200, { access_token: token, token_type: 'Bearer' })
    } else if (request.method === 'GET' && url.pathname === `/${provider}/user`) {
      calls.profile++
      const authorization = `${provider}:${request.headers.authorization}`
      const person = profiles.get(authorization)
      if (!person) return json(response, 401, { error: 'invalid_token' })
      profiles.delete(authorization)
      if (provider === 'twitter') {
        assert.equal(url.searchParams.get('user.fields'), 'description,profile_image_url')
      }
      json(response, 200, person)
    } else if (request.method === 'GET' && url.pathname === '/github/emails') {
      calls.githubEmails++
      const authorization = `${provider}:${request.headers.authorization}`
      const addresses = privateEmails.get(authorization)
      if (!addresses) return json(response, 401, { error: 'invalid_token' })
      privateEmails.delete(authorization)
      json(response, 200, addresses)
    } else {
      response.writeHead(404).end()
    }
  }

  const server = createHttpServer((request, response) => {
    void handle(request, response).catch(() => response.writeHead(500).end())
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const origin = `http://127.0.0.1:${server.address().port}`
  const env = {
    MOLECULE_TEST_OAUTH_URL: origin,
    OAUTH_GOOGLE_EMAILS_URL: '',
    OAUTH_GITHUB_EMAILS_URL: `${origin}/github/emails`,
    OAUTH_MICROSOFT_EMAILS_URL: '',
    OAUTH_MICROSOFT_TENANT_ID: 'common',
  }
  for (const provider of oauthProviders) {
    const prefix = `OAUTH_${provider.toUpperCase()}`
    env[`${prefix}_CLIENT_ID`] = oauthClientId(provider)
    env[`${prefix}_CLIENT_SECRET`] = secret
    env[`${prefix}_AUTHORIZE_URL`] = `${origin}/${provider}/authorize`
    env[`${prefix}_TOKEN_URL`] = `${origin}/${provider}/token`
    env[`${prefix}_USER_URL`] = `${origin}/${provider}/user`
  }
  return {
    calls,
    env,
    close: () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

/** SQS's JSON API over loopback using only the queue created by this scaffold check. */
async function startSqsFixture() {
  const prefix = `codex-test-rust-${randomUUID().slice(0, 8)}-`
  const accessKey = 'rust-sqs-scaffold-fixture'
  const queues = new Map()
  const steps = []
  const json = (response, status, value) =>
    response
      .writeHead(status, { 'content-type': 'application/x-amz-json-1.0' })
      .end(JSON.stringify(value))
  async function handle(request, response) {
    assert.equal(request.method, 'POST')
    assert.match(
      request.headers.authorization,
      new RegExp(`^AWS4-HMAC-SHA256 Credential=${accessKey}/`),
    )
    const action = request.headers['x-amz-target']
    const input = JSON.parse(await readText(request))
    const queue = queues.get(input.QueueUrl)
    let status = 200
    let result = {}
    switch (action) {
      case 'AmazonSQS.CreateQueue':
        assert.ok(input.QueueName.startsWith(prefix))
        result = {
          QueueUrl: `http://127.0.0.1:${server.address().port}/000000000000/${input.QueueName}`,
        }
        assert.ok(!queues.has(result.QueueUrl))
        queues.set(result.QueueUrl, { name: input.QueueName, message: undefined })
        break
      case 'AmazonSQS.GetQueueUrl': {
        assert.ok(input.QueueName.startsWith(prefix))
        const url = [...queues].find(([, item]) => item.name === input.QueueName)?.[0]
        if (url) {
          result = { QueueUrl: url }
        } else {
          status = 400
          result = {
            __type: 'AWS.SimpleQueueService.NonExistentQueue',
            message: 'Fixture queue absent',
          }
        }
        break
      }
      case 'AmazonSQS.SendMessage': {
        assert.ok(queue && !queue.message)
        const body = input.MessageBody
        assert.deepEqual(JSON.parse(body), { fixture: 'rust-scaffold-queue' })
        const id = randomUUID()
        const md5 = createHash('md5').update(body).digest('hex')
        queue.message = { MessageId: id, ReceiptHandle: randomUUID(), Body: body, MD5OfBody: md5 }
        result = { MessageId: id, MD5OfMessageBody: md5 }
        break
      }
      case 'AmazonSQS.ReceiveMessage':
        assert.ok(queue?.message)
        result = { Messages: [queue.message] }
        break
      case 'AmazonSQS.DeleteMessage':
        assert.ok(queue?.message)
        assert.equal(input.ReceiptHandle, queue.message.ReceiptHandle)
        queue.message = undefined
        break
      case 'AmazonSQS.DeleteQueue':
        assert.ok(queue && !queue.message)
        queues.delete(input.QueueUrl)
        break
      default:
        throw new Error('Unexpected SQS fixture operation')
    }
    steps.push(action.split('.')[1])
    json(response, status, result)
  }
  const server = createHttpServer((request, response) => {
    void handle(request, response).catch(() => json(response, 400, { __type: 'InvalidRequest' }))
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  return {
    env: {
      MOLECULE_SQS_QUEUE_PREFIX: prefix,
      SQS_ENDPOINT: `http://127.0.0.1:${server.address().port}`,
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: accessKey,
      AWS_SECRET_ACCESS_KEY: 'rust-sqs-scaffold-signing-fixture',
      AWS_SESSION_TOKEN: '',
      AWS_EC2_METADATA_DISABLED: 'true',
      NO_PROXY: '127.0.0.1,localhost',
    },
    assertDelivered() {
      assert.deepEqual(steps, [
        'GetQueueUrl',
        'CreateQueue',
        'SendMessage',
        'ReceiveMessage',
        'DeleteMessage',
        'GetQueueUrl',
        'DeleteQueue',
      ])
      assert.equal(queues.size, 0)
    },
    close: () =>
      new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

function oauthChallenge(verifier) {
  return createHash('sha256').update(verifier).digest('base64url')
}

function oauthCookie(response, name) {
  const definition = response.headers
    .getSetCookie()
    .find((value) => value.startsWith(`${name}=`) || value.startsWith(`__Host-${name}=`))
  assert.ok(definition?.includes('; HttpOnly'), `Expected an HttpOnly ${name} cookie.`)
  return definition
}

/** Use the OAuth wire contract and keep all redirects explicit and local. */
async function verifyOAuthExchange(baseURL, provider) {
  const fixture = localService('MOLECULE_TEST_OAUTH_URL', 'http:')
  const redirect = new URL(oauthRedirectPath, localService('APP_ORIGIN', 'http:'))
  const query = new URLSearchParams({ redirect_to: oauthRedirectPath })
  const flow = await fetch(`${baseURL}/users/oauth/${provider}?${query}`, { redirect: 'manual' })
  assert.equal(flow.status, 302)
  assert.equal(flow.headers.get('cache-control'), 'no-store')
  const authorizeURL = new URL(flow.headers.get('location'))
  assert.equal(authorizeURL.origin, fixture.origin)
  assert.equal(authorizeURL.pathname, `/${provider}/authorize`)
  const cookieNames = ['oauth_state', 'oauth_verifier', 'oauth_redirect']
  const flowCookies = cookieNames.map((name) => oauthCookie(flow, name).split(';')[0])
  const [state, verifier, path] = flowCookies.map((pair) => pair.slice(pair.indexOf('=') + 1))
  assert.equal(decodeURIComponent(path), oauthRedirectPath)
  assert.equal(authorizeURL.searchParams.get('state'), state)
  assert.equal(authorizeURL.searchParams.get('redirect_uri'), redirect.href)
  assert.equal(authorizeURL.searchParams.get('code_challenge'), oauthChallenge(verifier))
  assert.equal(authorizeURL.searchParams.get('code_challenge_method'), 'S256')

  const authorized = await fetch(authorizeURL, { redirect: 'manual' })
  assert.equal(authorized.status, 302)
  const callback = new URL(authorized.headers.get('location'))
  assert.equal(callback.origin, redirect.origin)
  assert.equal(callback.pathname, oauthRedirectPath)
  const code = callback.searchParams.get('code')
  assert.match(code, /^rust-[\da-f-]+$/)
  assert.equal(callback.searchParams.get('state'), state)

  const finish = (returnedState) =>
    fetch(`${baseURL}/users/log-in/oauth`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/json', cookie: flowCookies.join('; ') },
      body: JSON.stringify({ server: provider, code, state: returnedState }),
    })
  const assertStateMismatch = async (result) => {
    assert.equal(result.status, 403)
    assert.equal((await result.json()).errorKey, 'user.error.oauthStateMismatch')
  }
  const wrongState = `${state.startsWith('0') ? '1' : '0'}${state.slice(1)}`
  await assertStateMismatch(await finish(wrongState))
  const signedIn = await finish(state)
  assert.equal(signedIn.status, 200)
  const { props } = await signedIn.json()
  assert.equal(props.email, `${code}@example.test`)
  assert.equal(props.name, `${code}-name`)
  assert.equal(props.oauthServer, provider)
  assert.equal(props.emailVerified, provider !== 'twitter')
  const authorization = signedIn.headers.get('authorization')
  assert.ok(authorization?.startsWith('Bearer '))
  const tokenCookie = oauthCookie(signedIn, 'token').split(';')[0]
  const sessionCookie = oauthCookie(signedIn, 'sessionId').split(';')[0]
  for (const name of cookieNames) {
    assert.ok(oauthCookie(signedIn, name).includes('; Max-Age=0'))
  }
  // Replay the original cookies to verify the server has consumed the flow.
  await assertStateMismatch(await finish(state))

  const session = { cookie: `${tokenCookie}; ${sessionCookie}` }
  const currentUser = (headers) => fetch(`${baseURL}/users/me`, { headers, redirect: 'manual' })
  for (const headers of [{ authorization }, session]) {
    const current = await currentUser(headers)
    assert.equal(current.status, 200)
    assert.equal((await current.json()).props.id, props.id)
  }
  const logout = await fetch(`${baseURL}/users/logout`, {
    method: 'POST',
    redirect: 'manual',
    headers: { authorization },
  })
  assert.equal(logout.status, 200)
  assert.equal((await currentUser(session)).status, 401)
}

async function verifyOAuth(baseURL) {
  for (const provider of oauthExchangeProviders) await verifyOAuthExchange(baseURL, provider)
  const fixture = localService('MOLECULE_TEST_OAUTH_URL', 'http:')
  const query = new URLSearchParams({ redirect_to: oauthRedirectPath })
  for (const provider of oauthProviders.filter((name) => !oauthExchangeProviders.includes(name))) {
    const start = await fetch(`${baseURL}/users/oauth/${provider}?${query}`, { redirect: 'manual' })
    assert.equal(start.status, 302)
    const location = new URL(start.headers.get('location'))
    assert.equal(location.origin, fixture.origin)
    assert.equal(location.pathname, `/${provider}/authorize`)
    assert.equal(location.searchParams.get('client_id'), oauthClientId(provider))
    const scope = socialOAuthScopes[provider]
    if (scope) {
      assert.equal(location.searchParams.get('scope'), scope)
      assert.equal(location.searchParams.get('response_type'), 'code')
      assert.match(location.searchParams.get('state'), /^[a-f0-9]{64}$/)
      if (provider === 'discord') {
        assert.match(location.searchParams.get('code_challenge'), /^[\w-]{43}$/)
        assert.equal(location.searchParams.get('code_challenge_method'), 'S256')
      } else {
        assert.equal(location.searchParams.has('code_challenge'), false)
        assert.equal(location.searchParams.has('code_challenge_method'), false)
      }
    }
  }
}

function parseServeReport(stdout) {
  try {
    const report = JSON.parse(stdout)
    if (typeof report?.ok === 'boolean' && Array.isArray(report.results)) return report
  } catch (_error) {
    // A non-JSON CLI failure is reported without relaying its output.
  }
  return undefined
}

/** Summarize check failures without relaying subprocess output or fixture data. */
async function failedChecks(check) {
  return Promise.all(
    check.results
      .filter(({ status }) => ['failed', 'timeout', 'error'].includes(status))
      .map(async ({ name, status, errors, errorTotal, summary, logPath }) => {
        const log = logPath ? await readFile(logPath, 'utf8').catch(() => '') : ''
        const source = stripVTControlCharacters([...errors, log].join('\n'))
        const words = new Set(source.match(/\b[A-Z][A-Z_0-9]+\b/g) ?? [])
        const osErrors = Object.keys(osConstants.errno).filter((code) => words.has(code))
        const clippyLints = new Set(source.match(/\bclippy::[a-z][a-z0-9_]+\b/g) ?? [])
        const rustErrors = new Set(
          [...source.matchAll(/\berror\[(E\d{4})\]/g)].map(([, code]) => code),
        )
        const rustFailures = [...source.matchAll(/^test ([a-zA-Z0-9_:]+) \.\.\. FAILED$/gm)].map(
          ([, test]) => test,
        )
        const recognized = [
          ['assertion failure', /\bAssertionError\b/],
          ['test timeout', /(?:\bTest timed out\b|\bHook timed out\b)/i],
          [
            'dependency resolution failure',
            /cannot find (?:module|package)|failed to resolve import/i,
          ],
          [
            'worker exited',
            /worker (?:exited|terminated)|\bSIG(?:KILL|SEGV|ABRT|TERM)\b|\bout of memory\b|ERR_(?:IPC_CHANNEL_CLOSED|WORKER_[A-Z_]+)|\b(?:EAGAIN|ENOMEM|EPIPE)\b/i,
          ],
          ['filesystem limit', /\b(?:ENOSPC|EMFILE|ENFILE|EROFS)\b|no space left/i],
          ['Rust linker failed', /linking with .* failed|linker command failed|could not link/i],
          ['unsupported runtime', /unsupported (?:engine|node|platform)|EBADENGINE/i],
          ['invalid runner option', /unknown option|unexpected argument|ERR_PARSE_ARGS/i],
          ['invalid test configuration', /failed to load config|configuration error/i],
          ['unhandled test error', /unhandled (?:error|exception|rejection)/i],
          [
            'test launcher unavailable',
            /(?:vitest|node): (?:not found|Permission denied)|\b(?:ENOENT|EACCES)\b/i,
          ],
          ['runner invocation failed', /(?:^|\n)\s*error:|ERR_TEST_FAILURE|ELIFECYCLE/i],
          ['module syntax failure', /SyntaxError|ERR_REQUIRE_ESM|ERR_UNKNOWN_FILE_EXTENSION/i],
          ['module initialization failure', /ReferenceError|TypeError|ERR_DLOPEN_FAILED/i],
          ['no tests executed', /no (?:unit )?test (?:files|ran)|no tests (?:found|run)/i],
          ['greeting before sign-in', /Greeting before sign-in/],
          ['greeting after sign-in', /Greeting after sign-in/],
          ['greeting after changing profile', /Greeting after changing profile/],
          ['greeting after sign-out', /Greeting after sign-out/],
        ].flatMap(([label, pattern]) => (pattern.test(source) ? [label] : []))
        const tally = /^Tests (?:\d+ (?:failed|passed|skipped|todo) )+\(\d+\)$/.test(summary ?? '')
          ? summary
          : undefined
        const detail = [
          errorTotal > 0 ? `${errorTotal} reported errors` : undefined,
          tally,
          ...recognized,
          ...osErrors,
          ...clippyLints,
          ...rustErrors,
          ...rustFailures,
          log.length === 0 ? 'empty check log' : undefined,
        ]
          .filter(Boolean)
          .join(', ')
        return `${name} ${status}${detail ? ` (${detail})` : ''}`
      }),
  )
}

/** Exercise the CLI and the readiness route for both generated project shapes. */
async function verifyScaffolds(browser) {
  const sqlite = '@molecule/api-database-sqlite'
  const postgres = '@molecule/api-database-postgresql'
  const cors = '@molecule/api-middleware-cors-express'
  const localeResource = '@molecule/api-locales-resource'
  const localeConfig = '@molecule/api-locales-config'
  const activityFeed = '@molecule/api-resource-activity-feed'
  const address = '@molecule/api-resource-address'
  const article = '@molecule/api-resource-article'
  const booking = '@molecule/api-resource-booking'
  const bookmark = '@molecule/api-resource-bookmark'
  const cart = '@molecule/api-resource-cart'
  const aiProviders = [
    'alibaba',
    'anthropic',
    'deepseek',
    'google',
    'local',
    'minimax',
    'moonshot',
    'openai',
    'xai',
    'zhipu',
  ].map((name) => `@molecule/api-ai-${name}`)
  const oauthPackages = oauthProviders.map((name) => `@molecule/api-oauth-${name}`)
  const receiptPaymentPackages = receiptPaymentProviders.map(
    (name) => `@molecule/api-payments-${name}`,
  )
  const aiModels = '@molecule/api-resource-ai-models'
  const billing = '@molecule/api-billing-routes'
  const comment = '@molecule/api-resource-comment'
  const memoryRateLimit = '@molecule/api-rate-limit-memory'
  const redisRateLimit = '@molecule/api-rate-limit-redis'
  const memoryCache = '@molecule/api-cache-memory'
  const redisCache = '@molecule/api-cache-redis'
  const memcachedCache = '@molecule/api-cache-memcached'
  const memoryQueue = '@molecule/api-queue-memory'
  const redisQueue = '@molecule/api-queue-redis'
  const rabbitQueue = '@molecule/api-queue-rabbitmq'
  const sqsQueue = '@molecule/api-queue-sqs'
  const cron = '@molecule/api-cron-node-cron'
  const realtimeWs = '@molecule/api-realtime-ws'
  const filesystemUploads = '@molecule/api-uploads-filesystem'
  const auditDatabase = '@molecule/api-audit-database'
  const auditFile = '@molecule/api-audit-file'
  const fxRatesEcb = '@molecule/api-fx-rates-ecb'
  const fxRatesOpenExchange = '@molecule/api-fx-rates-openexchange'
  const emailMailgun = '@molecule/api-emails-mailgun'
  const emailSendGrid = '@molecule/api-emails-sendgrid'
  const analyticsAxiom = '@molecule/api-analytics-axiom'
  const analyticsMixpanel = '@molecule/api-analytics-mixpanel'
  const analyticsPostHog = '@molecule/api-analytics-posthog'
  const secretsDoppler = '@molecule/api-secrets-doppler'
  const secretsEnv = '@molecule/api-secrets-env'
  const secretsMolecule = '@molecule/api-secrets-molecule'
  const searchSqlite = '@molecule/api-search-sqlite'
  const searchPostgres = '@molecule/api-search-postgres'
  const searchMeilisearch = '@molecule/api-search-meilisearch'
  const searchTypesense = '@molecule/api-search-typesense'
  const vectorMemory = '@molecule/api-ai-vector-store-memory'
  const vectorChroma = '@molecule/api-ai-vector-store-chroma'
  const vectorPgvector = '@molecule/api-ai-vector-store-pgvector'
  const smsTwilio = '@molecule/api-sms-twilio'
  const smsVonage = '@molecule/api-sms-vonage'
  const eventType = '@molecule/api-resource-event-type'
  const flag = '@molecule/api-resource-feature-flag'
  const follow = '@molecule/api-resource-follow'
  const grade = '@molecule/api-resource-grade'
  const inventory = '@molecule/api-resource-inventory'
  const invoice = '@molecule/api-resource-invoice'
  const journal = '@molecule/api-resource-journal-entry'
  const medication = '@molecule/api-resource-medication'
  const meeting = '@molecule/api-resource-meeting'
  const order = '@molecule/api-resource-order'
  const paymentMethod = '@molecule/api-resource-payment-method'
  const product = '@molecule/api-resource-product'
  const property = '@molecule/api-resource-property'
  const reaction = '@molecule/api-resource-reaction'
  const readings = '@molecule/api-resource-readings'
  const reputation = '@molecule/api-reputation'
  const resourceTemplate = '@molecule/api-resource-template'
  const roomType = '@molecule/api-resource-room-type'
  const statusPage = '@molecule/api-resource-status-page'
  const streak = '@molecule/api-streak'
  const subscriber = '@molecule/api-resource-subscriber'
  const tag = '@molecule/api-resource-tag'
  const qrCode = '@molecule/api-qr-code'
  const audioRender = '@molecule/api-audio-render'
  const videoRender = '@molecule/api-video-render'
  const task = '@molecule/api-resource-task'
  const thread = '@molecule/api-resource-thread'
  const trash = '@molecule/api-trash'
  const versionHistory = '@molecule/api-resource-version-history'
  const workspace = '@molecule/api-resource-workspace'
  const notification = '@molecule/api-resource-notification'
  const notificationDatabase = '@molecule/api-notification-center-database'
  const notificationPreferences = '@molecule/api-notifications-preferences'
  const reinjectedResources = [
    realtimeWs,
    filesystemUploads,
    secretsEnv,
    auditDatabase,
    fxRatesEcb,
    '@molecule/api-resource-ai-conversation',
    '@molecule/api-resource-course',
    '@molecule/api-resource-device-auth-token',
    '@molecule/api-resource-firmware',
    '@molecule/api-resource-forum-thread',
    '@molecule/api-resource-message',
    '@molecule/api-resource-project',
    '@molecule/api-resource-review',
    '@molecule/api-resource-share',
    '@molecule/api-resource-wiki-page',
  ]
  const configuredPostgres = process.env.MOLECULE_TEST_POSTGRESQL_URL
  const connection = configuredPostgres
    ? localService('MOLECULE_TEST_POSTGRESQL_URL', ['postgres:', 'postgresql:'])
    : undefined
  if (connection) {
    const overrides = new Set([
      'host',
      'hostaddr',
      'port',
      'database',
      'dbname',
      'service',
      'servicefile',
    ])
    assert.ok(
      /^\/rust-[^/]+$/.test(connection.pathname) &&
        ![...connection.searchParams.keys()].some((key) => overrides.has(key.toLowerCase())),
      'Use a disposable rust-* PostgreSQL database without connection overrides in the query.',
    )
  }
  let redis
  let meilisearch
  let typesense
  if (browser) {
    assert.ok(connection, 'The Chromium matrix requires MOLECULE_TEST_POSTGRESQL_URL.')
    redis = localService('MOLECULE_TEST_REDIS_URL', 'redis:')
    meilisearch = localService('MOLECULE_TEST_MEILISEARCH_URL', 'http:')
    await waitForOK(new URL('/health', meilisearch), 'Meilisearch')
    if (process.env.MOLECULE_TEST_TYPESENSE_URL) {
      typesense = localService('MOLECULE_TEST_TYPESENSE_URL', 'http:')
      assert.ok(
        process.env.MOLECULE_TEST_TYPESENSE_API_KEY,
        'Configure the local Typesense test key.',
      )
      await waitForOK(new URL('/health', typesense), 'Typesense')
    }
  }
  const chroma = process.env.MOLECULE_TEST_CHROMA_URL
    ? localService('MOLECULE_TEST_CHROMA_URL', 'http:')
    : undefined
  if (chroma) {
    assert.ok(
      !chroma.username &&
        !chroma.password &&
        !chroma.search &&
        !chroma.hash &&
        chroma.pathname === '/',
      'Use a loopback Chroma origin without credentials or an endpoint path.',
    )
    await waitForOK(new URL('/api/v2/heartbeat', chroma), 'Chroma')
  }
  const memcachedServers = localMemcachedServers()
  const cacheRedis =
    memcachedServers && process.env.MOLECULE_TEST_REDIS_URL
      ? (redis ?? localService('MOLECULE_TEST_REDIS_URL', 'redis:'))
      : undefined
  const queueRedis = process.env.MOLECULE_TEST_REDIS_URL
    ? (redis ?? localService('MOLECULE_TEST_REDIS_URL', 'redis:'))
    : undefined
  const queueRabbit = process.env.MOLECULE_TEST_RABBITMQ_URL
    ? localService('MOLECULE_TEST_RABBITMQ_URL', 'amqp:')
    : undefined
  const root = await mkdtemp(join(tmpdir(), 'rust-'))
  const browserCases = []
  let frontendUnitFailure
  const stripeSlots = new Set([
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'STRIPE_PUBLISHABLE_KEY',
    'VITE_STRIPE_PUBLISHABLE_KEY',
    ...Object.keys(process.env).filter((name) => /(?:^|_)STRIPE(?:_|$)/i.test(name)),
  ])
  const stripeDisabled = Object.fromEntries([...stripeSlots].map((name) => [name, '']))
  let oauth
  async function run(args, cwd = root, env = {}) {
    const serveCheck = args[0] === 'check' && args[1] === '--steps' && args[2] === 'serve'
    const command = serveCheck ? [...args, '--json'] : args
    const result = await execa(process.execPath, [cli, ...command], {
      cwd,
      env: { ...oauth.env, ...env },
      reject: false,
    })
    const serveReport = serveCheck && parseServeReport(result.stdout)
    if (result.failed || (serveReport && serveReport.ok !== true)) {
      const output = `${result.stdout}\n${result.stderr}`
      const clientFailure = output.match(
        /Rust scaffold client verification failed during ([A-Za-z0-9 -]{1,60}) \((?:assertion|request) failed\)\.(?: Check line (\d{1,5})\.)?/,
      )
      const readiness = output.includes('The service did not answer at 127.0.0.1:')
      const start = output.match(
        /The start script exited with status (\d{1,3}) before the service answered\./,
      )?.[1]
      const diagnostics = serveReport ? await failedChecks(serveReport) : []
      const reason = clientFailure
        ? ` Client phase failed during ${clientFailure[1]}.${clientFailure[2] ? ` Check line ${clientFailure[2]}.` : ''}`
        : readiness
          ? ' The service did not become ready.'
          : start
            ? ` The start script exited with status ${start}.`
            : ''
      const detail = diagnostics.length > 0 ? ` ${diagnostics.join(', ')}.` : ''
      throw new Error(`Rust scaffold verification failed during mlcl ${args[0]}.${reason}${detail}`)
    }
    if (serveCheck && !serveReport)
      throw new Error('The Rust scaffold serve check returned no report.')
    return result.stdout
  }
  async function verifyDatabaseSearchSelection() {
    const project = join(root, 'rust-native-search')
    const flags = ['--language', 'rust', '--type', 'api', '--no-verify', '--skip-install']
    await run(['create', project, ...flags])
    async function assertSelection(directory, database, search) {
      const state = JSON.parse(await readFile(join(directory, 'molecule.rust.json'), 'utf8'))
      assert.equal(state.database, database)
      for (const packages of [state.declared, state.injected]) {
        assert.deepEqual(
          packages.filter((name) => [searchSqlite, searchPostgres].includes(name)),
          [search],
        )
      }
    }
    await assert.rejects(run(['add', searchPostgres, '--inject'], project))
    await run(['add', searchSqlite, '--inject'], project)
    await assertSelection(project, sqlite, searchSqlite)
    await assert.rejects(run(['swap', searchPostgres, '--replace', searchSqlite], project))
    await run(['swap', postgres, '--replace', sqlite], project)
    await assertSelection(project, postgres, searchPostgres)
    await run(['swap', sqlite, '--replace', postgres], project)
    await assertSelection(project, sqlite, searchSqlite)
    await assert.rejects(
      run([
        'create',
        join(root, 'rust-incompatible-search'),
        ...flags,
        '--packages',
        `${sqlite},${searchPostgres}`,
      ]),
    )
    const inferred = join(root, 'rust-postgres-search')
    await run(['create', inferred, ...flags, '--packages', searchPostgres])
    await assertSelection(inferred, postgres, searchPostgres)
  }
  function cacheEnv(cache) {
    const sharedMemcached =
      cache === memcachedCache &&
      (!memcachedServers.includes(',') ||
        memcachedServers.split(',').every((server) => !server.startsWith('[')))
    return {
      MOLECULE_CACHE_PREFIX: `rust-cache-${randomUUID()}`,
      MOLECULE_CACHE_LAYOUT: cache === redisCache || sharedMemcached ? 'typescript' : 'native',
      MOLECULE_RUST_TEST_CACHE: '1',
      ...(cache === redisCache && { REDIS_URL: cacheRedis.href }),
      ...(cache === memcachedCache && { MEMCACHED_SERVERS: memcachedServers }),
    }
  }
  async function swapCache(project, manifest, cache, previous) {
    await run(['swap', cache, '--replace', previous], project)
    const { injected } = JSON.parse(await readFile(manifest, 'utf8'))
    assert.ok(injected.includes(cache), 'The replacement cache must remain injected.')
    assert.ok(!injected.includes(previous), 'The old cache must be removed from startup.')
  }
  async function checkMemcached(project, env) {
    const listen = `127.0.0.1:${await port()}`
    const ready = `http://${listen}/health/ready`
    const settings = {
      ...env,
      MOLECULE_LISTEN_ADDR: listen,
      MOLECULE_RUST_TEST_SEARCH: '',
      ...cacheEnv(memcachedCache),
    }
    const result = JSON.parse(await run(['check', '--steps', 'unit', '--json'], project, settings))
    await verifyCacheUnit(result.results)
    await run(
      [
        'check',
        '--steps',
        'serve',
        '--ready',
        ready,
        '--run',
        [process.execPath, verifier, '--cache-ready', ready].map(shellWord).join(' '),
      ],
      project,
      settings,
    )
  }
  function queueEnv(provider) {
    return {
      MOLECULE_RUST_TEST_QUEUE: '1',
      MOLECULE_QUEUE_PREFIX: `rust-queue-${randomUUID()}`,
      ...(provider === redisQueue && { REDIS_URL: queueRedis.href }),
      ...(provider === rabbitQueue && { RABBITMQ_URL: queueRabbit.href }),
    }
  }
  async function swapQueue(project, manifest, provider, previous) {
    await run(['swap', provider, '--replace', previous], project)
    const { injected } = JSON.parse(await readFile(manifest, 'utf8'))
    assert.deepEqual(
      injected.filter((name) => [memoryQueue, redisQueue, rabbitQueue, sqsQueue].includes(name)),
      [provider],
    )
  }
  async function checkQueue(project, env, provider, fixture = {}) {
    const settings = {
      ...env,
      MOLECULE_RUST_TEST_CACHE: '',
      MOLECULE_RUST_TEST_SEARCH: '',
      ...queueEnv(provider),
      ...fixture,
    }
    const result = JSON.parse(await run(['check', '--steps', 'unit', '--json'], project, settings))
    await verifyQueueUnit(result.results)
  }
  async function verify(
    project,
    credential,
    database,
    fullStack,
    { assertDatabaseAbsent, cache, queue } = {},
  ) {
    const apiPort = await port()
    const listen = `127.0.0.1:${apiPort}`
    const vitePort = fullStack ? await port() : undefined
    const frontend = vitePort ? `http://127.0.0.1:${vitePort}` : undefined
    const browserResult = join(root, `${database}-chromium.json`)
    const vectorPrefix = `rustv_${randomUUID().replaceAll('-', '').slice(0, 16)}_`
    const oauthBefore = { ...oauth.calls }
    const roomTypeAdmin = `rust-${randomUUID()}`
    const roomTypeAdminId = join(root, `${roomTypeAdmin}.id`)
    const uploadPath = join(root, `rust-uploads-${randomUUID()}`)
    const auditPath = join(root, `rust-audit-${randomUUID()}`)
    const videoMedia = join(root, `rust-video-media-${randomUUID()}`)
    const videoOutput = join(root, `rust-video-output-${randomUUID()}`)
    const audioMedia = join(root, `rust-audio-media-${randomUUID()}`)
    const audioOutput = join(root, `rust-audio-output-${randomUUID()}`)
    const ffmpeg = process.env.MOLECULE_TEST_FFMPEG || '/usr/bin/ffmpeg'
    await Promise.all([
      mkdir(videoMedia),
      mkdir(videoOutput),
      mkdir(audioMedia),
      mkdir(audioOutput),
    ])
    const fixtureVideo = join(videoMedia, 'rust-fixture.mp4')
    const fixtureAudio = join(audioMedia, 'rust-fixture.wav')
    const canRender = await stat(ffmpeg).then(
      (file) => file.isFile(),
      (error) => {
        if (error.code !== 'ENOENT' || process.env.MOLECULE_TEST_FFMPEG) throw error
        return false
      },
    )
    if (canRender) {
      await execa(ffmpeg, [
        '-nostdin',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'color=c=blue:s=64x48:r=15',
        '-t',
        '1',
        '-c:v',
        'libx264',
        '-threads',
        '1',
        fixtureVideo,
      ])
      await execa(ffmpeg, [
        '-nostdin',
        '-loglevel',
        'error',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=1:sample_rate=44100',
        '-c:a',
        'pcm_s16le',
        fixtureAudio,
      ])
    } else {
      await Promise.all([
        writeFile(fixtureVideo, 'rust-video-fixture'),
        writeFile(fixtureAudio, 'rust-audio-fixture'),
      ])
    }
    const env = {
      ...stripeDisabled,
      ...(cache && cacheEnv(cache)),
      ...(queue && queueEnv(queue)),
      ...(await signingFixture(root, database, fullStack)),
      DATABASE_URL: credential,
      TWILIO_ACCOUNT_SID: '',
      TWILIO_AUTH_TOKEN: '',
      TWILIO_FROM_NUMBER: '',
      VONAGE_API_KEY: '',
      VONAGE_API_SECRET: '',
      VONAGE_FROM_NUMBER: '',
      ...(database === 'postgresql' && { DATABASE_POOL_MAX: '3' }),
      MOLECULE_LISTEN_ADDR: listen,
      MOLECULE_API_LOCALE: 'en',
      MOLECULE_SESSION_KEY: randomBytes(32).toString('hex'),
      MOLECULE_REALTIME_PUBLIC_ROOMS: '',
      FILE_UPLOAD_PATH: uploadPath,
      MOLECULE_AUDIT_FILE_DIR: auditPath,
      FFMPEG_PATH: ffmpeg,
      MOLECULE_VIDEO_MEDIA_ROOT: videoMedia,
      MOLECULE_VIDEO_OUTPUT_DIR: videoOutput,
      MOLECULE_AUDIO_MEDIA_ROOT: audioMedia,
      MOLECULE_AUDIO_OUTPUT_DIR: audioOutput,
      MOLECULE_RUST_TEST_FFMPEG_AVAILABLE: canRender ? '1' : '0',
      ECB_FX_BASE_URL: '',
      MOLECULE_RUST_TEST_SEARCH: meilisearch ? '1' : '',
      CHROMA_URL: chroma?.href ?? '',
      CHROMA_API_KEY: '',
      CHROMA_TENANT: '',
      CHROMA_DATABASE: '',
      CHROMA_COLLECTION_PREFIX: `rust-${randomUUID()}-`,
      PGVECTOR_SCHEMA: 'public',
      PGVECTOR_TABLE_PREFIX: vectorPrefix,
      ...(meilisearch && {
        MEILISEARCH_URL: meilisearch.href,
        MEILISEARCH_API_KEY: process.env.MOLECULE_TEST_MEILISEARCH_API_KEY ?? '',
      }),
      ...(typesense && {
        TYPESENSE_URL: typesense.href,
        TYPESENSE_API_KEY: process.env.MOLECULE_TEST_TYPESENSE_API_KEY,
      }),
      MOLECULE_AI_CONVERSATION_PROVIDER: '',
      MOLECULE_GRADE_ADMIN_USER_IDS: '',
      MOLECULE_INVENTORY_ADMIN_USER_IDS: '',
      MOLECULE_PRODUCT_ADMIN_USER_IDS: '',
      MOLECULE_STATUS_ADMIN_USER_IDS: '',
      MOLECULE_ROOM_TYPE_ADMIN_USER_IDS: '',
      MOLECULE_RUST_FIXTURE_ROOM_ADMIN: roomTypeAdmin,
      MOLECULE_RUST_FIXTURE_ROOM_PASSWORD: randomBytes(24).toString('hex'),
      MOLECULE_RUST_FIXTURE_ROOM_ADMIN_ID: roomTypeAdminId,
      NODE_ENV: 'development',
      APPLE_SHARED_SECRET: '',
      APPLE_ALLOW_SANDBOX_RECEIPTS: '',
      APPLE_BUNDLE_ID: '',
      APPLE_IAP_BUNDLE_ID: '',
      GOOGLE_API_SERVICE_KEY_OBJECT: '',
      GOOGLE_PLAY_PACKAGE_NAME: '',
      STRIPE_WEBHOOK_SECRET: '',
      PAYMENT_NOTIFICATION_REQUIRE_SECRET: 'true',
      PAYMENT_NOTIFICATION_SECRET: `rust-${randomBytes(24).toString('hex')}`,
      DASHSCOPE_API_KEY: 'rust-loopback-fixture',
      DASHSCOPE_BASE_URL: 'http://127.0.0.1:1',
      DASHSCOPE_COMPLETIONS_PATH: '/v1/chat/completions',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:1',
      DEEPSEEK_API_KEY: 'rust-loopback-fixture',
      DEEPSEEK_BASE_URL: 'http://127.0.0.1:1',
      DEEPSEEK_COMPLETIONS_PATH: '/chat/completions',
      GOOGLE_AI_API_KEY: '',
      GOOGLE_AI_BASE_URL: 'http://127.0.0.1:1',
      GOOGLE_AI_MODEL: 'gemini-4-hydrogen',
      LOCAL_AI_API_KEY: '',
      LOCAL_AI_BASE_URL: 'http://127.0.0.1:1/v1',
      MINIMAX_API_KEY: 'rust-loopback-fixture',
      MINIMAX_BASE_URL: 'http://127.0.0.1:1',
      MINIMAX_COMPLETIONS_PATH: '/v1/chat/completions',
      MOONSHOT_API_KEY: 'rust-loopback-fixture',
      MOONSHOT_BASE_URL: 'http://127.0.0.1:1',
      MOONSHOT_COMPLETIONS_PATH: '/v1/chat/completions',
      OPENAI_API_KEY: '',
      OPENAI_BASE_URL: 'http://127.0.0.1:1',
      XAI_API_KEY: '',
      XAI_BASE_URL: 'http://127.0.0.1:1',
      ZHIPU_API_KEY: 'rust-loopback-fixture',
      ZHIPU_BASE_URL: 'http://127.0.0.1:1',
      ZHIPU_COMPLETIONS_PATH: '/api/paas/v4/chat/completions',
      APP_ORIGIN: frontend ?? 'http://127.0.0.1:1',
      ...(frontend && {
        VITE_PORT: String(vitePort),
        VITE_HOST: '127.0.0.1',
        VITE_API_URL: '',
        BROWSER: 'none',
        APP_BASE: frontend,
      }),
      ...(browser &&
        frontend && {
          REDIS_URL: redis.href,
          MOLECULE_RATE_LIMIT_PREFIX: `rust-${randomUUID()}:`,
          MOL_E2E_PROVIDER: 'playwright',
          MOL_RUST_E2E_COMMENTS: '1',
          MOL_RUST_E2E_REALTIME: '1',
          MOL_RUST_E2E_SESSION_RENEWAL: '1',
          JWT_REFRESH_TIME: '1500',
          MOLECULE_REALTIME_PUBLIC_ROOMS: '1',
        }),
      MOLECULE_BILLING_TIERS_JSON: JSON.stringify([
        { id: 'free', name: 'Free', features: [] },
        {
          id: 'rust-pro',
          name: 'Pro',
          features: [],
          priceMonthly: 1200,
          stripePriceId: 'price_rust_fixture',
        },
      ]),
    }
    const results = []
    const stages = fullStack
      ? [
          ['typecheck,lint,build', project],
          ['unit', join(project, 'api')],
        ]
      : [['typecheck,lint,build,unit', project]]
    for (const [steps, directory] of stages) {
      const check = JSON.parse(await run(['check', '--steps', steps, '--json'], directory, env))
      results.push(...check.results)
      if (check.ok === true) continue
      const failedSteps = await failedChecks(check)
      throw new Error(`Rust ${database} scaffold check failed (${failedSteps.join(', ')}).`)
    }
    const unitLogs = await Promise.all(
      results
        .filter(({ kind, status }) => kind === 'unit' && status === 'passed')
        .map(({ logPath }) => readFile(logPath, 'utf8')),
    )
    assert.ok(
      unitLogs.some((log) =>
        log.includes('test molecule::tests::sms_bonds_one_selected_provider ... ok'),
      ),
      'The generated Rust SMS providers must pass the singleton bond check.',
    )
    assert.ok(
      unitLogs.some((log) =>
        log.includes(
          'test molecule::ocr_tests::ocr_bonds_exclusively_and_checks_required_configuration ... ok',
        ),
      ),
      'The generated Rust OCR providers must pass the singleton bond check.',
    )
    assert.ok(
      unitLogs.some((log) =>
        log.includes(
          'test molecule::vector_tests::vector_bonds_require_exclusive_selection_and_database_compatibility ... ok',
        ),
      ),
      'The generated Rust vector providers must pass the singleton bond check.',
    )
    const tesseract = process.env.MOLECULE_TEST_TESSERACT
    if (tesseract) {
      const ocr = await execa(
        'cargo',
        ['test', 'generated_ocr_recognizes_the_live_tesseract_fixture', '--', '--ignored'],
        {
          cwd: fullStack ? join(project, 'api') : project,
          env: { MOLECULE_TEST_TESSERACT: tesseract, MOLECULE_RUST_TEST_OCR_IMAGE: ocrImage },
          reject: false,
        },
      )
      assert.ok(
        !ocr.failed &&
          ocr.stdout.includes(
            'test molecule::ocr_tests::generated_ocr_recognizes_the_live_tesseract_fixture ... ok',
          ),
        'The generated Rust OCR bond must recognize text in the live Tesseract fixture.',
      )
    }
    assert.ok(
      unitLogs.some((log) =>
        log.includes(
          'test molecule::database_search_tests::database_search_uses_the_application_pool ... ok',
        ),
      ),
      'The generated SQLite search provider must use the application database pool.',
    )
    if (connection && fullStack && database === 'postgresql') {
      const contract = await execa(
        'cargo',
        ['test', 'postgres_search_uses_the_application_pool', '--', '--ignored'],
        {
          cwd: join(project, 'api'),
          env: { MOLECULE_RUST_TEST_DATABASE_SEARCH_POSTGRES: connection.href },
          reject: false,
        },
      )
      assert.ok(
        !contract.failed &&
          contract.stdout.includes(
            'test molecule::database_search_tests::postgres_search_uses_the_application_pool ... ok',
          ),
        'The generated PostgreSQL search provider must use the live application database pool.',
      )
    }
    assert.ok(
      unitLogs.some((log) =>
        log.includes(
          'test molecule::secrets_tests::one_secrets_provider_uses_only_application_settings_at_startup ... ok',
        ),
      ),
      'The generated Rust secrets providers must pass the scoped credential check.',
    )
    assert.ok(
      unitLogs.some((log) =>
        log.includes(
          'test molecule::tests::injected_cron_runs_jobs_and_closes_with_the_application ... ok',
        ),
      ),
      'The generated cron provider must run its jobs and shut down with the application.',
    )
    if (fullStack) {
      assert.ok(
        unitLogs.some((log) =>
          log.includes(
            'test molecule::tests::injected_file_audit_persists_and_exports_records ... ok',
          ),
        ),
        'The selected Rust file audit provider must persist and export records.',
      )
    }
    if (meilisearch) {
      assert.ok(
        unitLogs.some((log) =>
          /test molecule::tests::injected_search_provider_reads_live_index_documents \.\.\. ok/.test(
            log,
          ),
        ),
        'The generated Rust search provider must pass the live index check.',
      )
    }
    if (cache) await verifyCacheUnit(results)
    if (queue) await verifyQueueUnit(results)
    const migration = await installMigrationFixture(
      fullStack ? join(project, 'api') : project,
      fullStack,
    )
    const ready = `http://${listen}/health/ready`
    const commands = [
      [
        process.execPath,
        verifier,
        `http://${listen}/api`,
        '--resources',
        '--all-ai',
        '--streak',
        '--reputation',
        '--readings',
        '--event-type',
        '--journal',
        '--medication',
        '--meeting',
        '--booking',
        '--property',
        '--workspace',
        '--invoice',
        '--activity-feed',
        '--article',
        '--thread',
        '--cart',
        '--grade',
        '--inventory',
        '--order',
        '--project',
        '--message',
        '--review',
        '--forum-thread',
        '--ai-conversation',
        '--firmware',
        '--resource-share',
        '--resource-template',
        '--trash',
        '--version-history',
        '--wiki-page',
        '--room-type',
        '--task',
        '--status-page',
        '--tag',
        '--qr-code',
        '--audio-render',
        '--video-render',
        '--subscriber',
        '--product',
        '--oauth',
        '--receipt-payments',
        '--payment-methods',
      ],
    ]
    if (cache) commands.unshift([process.execPath, verifier, '--cache-ready', ready])
    if (browser && frontend)
      commands.push([process.execPath, verifier, '--browser-project', browserResult])
    if (assertDatabaseAbsent) {
      await assertDatabaseAbsent()
      commands.unshift(migration.firstStart)
    }
    try {
      await run(
        [
          'check',
          '--steps',
          'serve',
          '--ready',
          ready,
          '--run',
          commands.map((args) => args.map(shellWord).join(' ')).join(' && '),
        ],
        project,
        env,
      )
    } catch (error) {
      const result = browser && frontend ? await readBrowserResult(browserResult) : undefined
      if (result?.failure)
        throw new Error(`${database} Chromium verification failed: ${result.failure}.`, {
          cause: error,
        })
      throw error
    }
    assert.equal(await readFile(join(uploadPath, '.gitignore'), 'utf8'), '*\n')
    if (fullStack) assert.ok((await stat(auditPath)).isDirectory())
    else await assert.rejects(stat(auditPath), { code: 'ENOENT' })
    const roomTypeAdminUserId = await readFile(roomTypeAdminId, 'utf8')
    assert.match(roomTypeAdminUserId, /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i)
    // Reload the generated server with a trusted grant for the user created through its API.
    await run(
      [
        'check',
        '--steps',
        'serve',
        '--ready',
        ready,
        '--run',
        [
          [
            process.execPath,
            verifier,
            `http://${listen}/api`,
            '--room-type-admin',
            '--grade-admin',
            '--inventory-order-admin',
            '--resource-locale',
          ],
          migration.afterRestart,
        ]
          .map((args) => args.map(shellWord).join(' '))
          .join(' && '),
      ],
      project,
      {
        ...env,
        MOLECULE_API_LOCALE: 'fr',
        MOLECULE_GRADE_ADMIN_USER_IDS: roomTypeAdminUserId,
        MOLECULE_INVENTORY_ADMIN_USER_IDS: roomTypeAdminUserId,
        MOLECULE_PRODUCT_ADMIN_USER_IDS: roomTypeAdminUserId,
        MOLECULE_ROOM_TYPE_ADMIN_USER_IDS: roomTypeAdminUserId,
      },
    )
    await migration.cleanup()
    if (chroma || database === 'postgresql') {
      const vector = await execa(
        'cargo',
        ['test', 'generated_vector_store_reads_live_records', '--', '--ignored'],
        {
          cwd: fullStack ? join(project, 'api') : project,
          env,
          reject: false,
        },
      )
      if (database === 'postgresql') {
        const pool = createPool({ connectionString: credential, max: 1 })
        try {
          await pool.query(`DROP TABLE IF EXISTS "${vectorPrefix}collections"`)
        } finally {
          await pool.end()
        }
      }
      assert.ok(
        !vector.failed &&
          vector.stdout.includes(
            'test molecule::vector_tests::generated_vector_store_reads_live_records ... ok',
          ),
        'The generated vector store must write and query a live embedding.',
      )
      const provider = database === 'postgresql' ? 'pgvector' : 'Chroma'
      const scaffold = fullStack ? 'React and Axum scaffold' : 'standalone Axum scaffold'
      console.log(`The ${scaffold} wrote and queried an embedding through live ${provider}.`)
    }
    for (const [route, count] of Object.entries(oauthBefore)) {
      const expected = route === 'githubEmails' ? 1 : oauthExchangeProviders.length
      assert.equal(
        oauth.calls[route],
        count + expected,
        `Unexpected OAuth fixture request count for ${route}.`,
      )
    }
    if (browser && frontend) {
      const result = await readBrowserResult(browserResult)
      assert.ok(result?.browserVersion, 'The Chromium runner must record a passing journey.')
      browserCases.push({ database, ...result, oauthFixture: 'passed' })
      console.log(
        `React and Axum passed the live Chromium journey on ${database} with Docker Redis.`,
      )
    }
    return env
  }
  try {
    oauth = await startOAuthFixture()
    await verifyDatabaseSearchSelection()
    for (const shape of ['api', 'full-stack']) {
      const project = join(root, `rust-${shape}`)
      const fullStack = shape === 'full-stack'
      await run([
        'create',
        project,
        fullStack && browser ? '--backend' : '--language',
        'rust',
        '--type',
        shape,
        '--no-verify',
        '--json',
      ])
      const api = shape === 'api' ? project : join(project, 'api')
      await run(['add', cors, '--inject'], project)
      await run(['add', localeConfig], project)
      const localeState = JSON.parse(await readFile(join(api, 'molecule.rust.json'), 'utf8'))
      assert.ok(localeState.declared.includes(localeConfig))
      assert.ok(!localeState.injected.includes(localeConfig))
      await run(['add', localeConfig, localeResource, '--inject'], project)
      await run(['add', address], project)
      const declared = JSON.parse(await readFile(join(api, 'molecule.rust.json'), 'utf8'))
      assert.ok(declared.declared.includes(address))
      assert.ok(!declared.injected.includes(address))
      await run(['add', address, '--inject'], project)
      await run(['add', bookmark, '--inject'], project)
      await run(['add', aiModels, ...aiProviders, '--inject'], project)
      await run(['add', ...oauthPackages, '--inject'], project)
      await run(['add', billing, ...receiptPaymentPackages, '--inject'], project)
      const useRedis = Boolean(browser && fullStack)
      await run(['add', redisRateLimit], project)
      let cache = memcachedServers && !fullStack ? memoryCache : undefined
      if (cache) await run(['add', cache, '--inject'], project)
      let queue = memoryQueue
      await run(['add', queue, '--inject'], project)
      await run(['add', redisQueue], project)
      const queueState = JSON.parse(await readFile(join(api, 'molecule.rust.json'), 'utf8'))
      assert.ok(queueState.declared.includes(redisQueue))
      assert.ok(!queueState.injected.includes(redisQueue))
      await assert.rejects(run(['add', redisQueue, '--inject'], project))
      await run(['add', comment, '--inject'], project)
      await assert.rejects(run(['add', redisRateLimit, '--inject'], project))
      await assert.rejects(run(['swap', redisRateLimit, '--replace', redisRateLimit], project))
      if (useRedis) {
        await run(['swap', redisRateLimit, '--replace', memoryRateLimit], project)
        await assert.rejects(run(['add', memoryRateLimit, '--inject'], project))
      }
      await run(['add', flag, follow, reaction, streak, '--inject'], project)
      await run(['add', reputation, readings, cron, '--inject'], project)
      await run(
        [
          'add',
          activityFeed,
          article,
          booking,
          cart,
          eventType,
          grade,
          inventory,
          invoice,
          journal,
          medication,
          meeting,
          order,
          paymentMethod,
          product,
          property,
          qrCode,
          resourceTemplate,
          roomType,
          statusPage,
          subscriber,
          tag,
          task,
          thread,
          trash,
          versionHistory,
          audioRender,
          videoRender,
          workspace,
          ...reinjectedResources,
          '--inject',
        ],
        project,
      )
      await run(['add', notification, '--inject'], project)
      await run(['add', notificationPreferences, '--inject'], project)
      await run(['add', auditFile], project)
      await assert.rejects(run(['add', auditFile, '--inject'], project))
      if (meilisearch) await run(['add', searchMeilisearch, '--inject'], project)
      await run(['add', smsVonage], project)
      await run(['add', smsTwilio, '--inject'], project)
      await assert.rejects(run(['add', smsVonage, '--inject'], project))
      const manifest = join(api, 'molecule.rust.json')
      const state = JSON.parse(await readFile(manifest, 'utf8'))
      assert.equal(state.database, sqlite)
      assert.ok(state.injected.includes(localeConfig))
      assert.ok(state.injected.includes(localeResource))
      assert.ok(state.injected.includes(cors))
      assert.ok(state.injected.includes(address))
      assert.ok(state.injected.includes(bookmark))
      for (const component of [
        ...aiProviders,
        ...oauthPackages,
        ...receiptPaymentPackages,
        aiModels,
        streak,
        reputation,
        readings,
        activityFeed,
        article,
        booking,
        cart,
        eventType,
        grade,
        inventory,
        invoice,
        journal,
        medication,
        meeting,
        order,
        paymentMethod,
        product,
        property,
        qrCode,
        resourceTemplate,
        roomType,
        statusPage,
        subscriber,
        tag,
        task,
        thread,
        trash,
        versionHistory,
        audioRender,
        videoRender,
        workspace,
        ...reinjectedResources,
      ]) {
        assert.ok(state.injected.includes(component))
      }
      assert.ok(state.injected.includes(billing))
      assert.ok(state.injected.includes('@molecule/api-resource-payment'))
      assert.ok(!state.injected.includes('@molecule/api-payments-stripe'))
      assert.ok(state.injected.includes(comment))
      assert.equal(state.injected.includes(redisRateLimit), useRedis)
      assert.equal(state.injected.includes(memoryRateLimit), !useRedis)
      assert.equal(state.declared.includes(memoryRateLimit), !useRedis)
      if (cache) assert.ok(state.injected.includes(cache))
      assert.ok(state.injected.includes(flag))
      assert.ok(state.injected.includes(follow))
      assert.ok(state.injected.includes(reaction))
      assert.ok(state.injected.includes(realtimeWs))
      assert.ok(state.injected.includes(filesystemUploads))
      assert.ok(state.injected.includes(secretsEnv))
      assert.ok(state.injected.includes(auditDatabase))
      assert.ok(state.declared.includes(auditFile))
      assert.ok(!state.injected.includes(auditFile))
      assert.equal(state.injected.includes(searchMeilisearch), Boolean(meilisearch))
      assert.ok(state.declared.includes(smsVonage))
      assert.ok(state.injected.includes(smsTwilio))
      assert.ok(!state.injected.includes(smsVonage))
      assert.ok(state.injected.includes(notification))
      assert.ok(state.injected.includes(notificationDatabase))
      assert.ok(state.injected.includes(notificationPreferences))
      assert.ok(state.injected.includes('@molecule/api-resource-user'))
      const cargoPath = join(api, 'Cargo.toml')
      const cargo = await readFile(cargoPath, 'utf8')
      for (const provider of receiptPaymentProviders) {
        assert.ok(cargo.includes(`molecule-api-payments-${provider} =`))
      }
      for (const crate of [
        'ai-conversation',
        'course',
        'cron-tokio',
        'device-auth-token',
        'firmware',
        'uploads-filesystem',
        'audit-providers',
        'fx-rates-providers',
        'i18n-simple',
        'search',
        'sms-twilio',
        'sms-vonage',
      ]) {
        assert.ok(cargo.includes(`molecule-api-${crate} =`))
      }
      const wiring = await readFile(join(api, 'src', 'molecule.rs'), 'utf8')
      assert.ok(wiring.includes('Courses::open('))
      assert.ok(wiring.includes('DeviceTokens::open('))
      assert.ok(wiring.includes('api.merge(provider.router("/realtime"))'))
      assert.ok(wiring.includes('Filesystem::from_env(max_bytes).await?'))
      assert.ok(wiring.includes('DatabaseAudit::open(bonds.require(DATABASE)?).await?'))
      assert.ok(wiring.includes('bonds.expect_bond(AUDIT)'))
      assert.ok(wiring.includes('config.bond_audit(&bonds, settings.as_ref()).await?'))
      assert.ok(wiring.includes('config.bond_fx_rates(&bonds, settings.as_ref())?'))
      assert.ok(wiring.includes('bonds.expect_bond(FX_RATES)'))
      assert.ok(wiring.includes('bonds.expect_bond(SEARCH)'))
      assert.ok(wiring.includes('config.bond_sms(&bonds)?'))
      assert.ok(wiring.includes('Auth::with_jwt_registry('))
      assert.ok(wiring.includes('JsonWebToken::configured_asymmetric(settings.as_ref())'))
      assert.ok(wiring.includes('bonds.get_or_bond(JWT, Arc::new(signer))'))
      assert.ok(wiring.includes('RedisRateLimit::lazy_with_settings('))
      assert.ok(wiring.includes('config.bond_locales(&bonds'))
      assert.ok(wiring.includes('FeatureFlagResource::with_registry('))
      assert.ok(wiring.includes('auth.bond_device_service(&bonds)'))
      await run(
        ['add', ...reinjectedResources, ...(meilisearch ? [searchMeilisearch] : []), '--inject'],
        project,
      )
      assert.deepEqual(JSON.parse(await readFile(manifest, 'utf8')), state)
      assert.equal(await readFile(cargoPath, 'utf8'), cargo)
      const localUptime = '@molecule/api-uptime-fetch'
      const hostedUptime = '@molecule/api-uptime-molecule'
      await run(['add', localUptime, '--inject'], project)
      await assert.rejects(run(['add', hostedUptime, '--inject'], project))
      await run(['swap', hostedUptime, '--replace', localUptime], project)
      const hosted = JSON.parse(await readFile(manifest, 'utf8'))
      assert.ok(hosted.injected.includes(hostedUptime))
      assert.ok(!hosted.injected.includes(localUptime))
      await run(['swap', localUptime, '--replace', hostedUptime], project)
      const local = JSON.parse(await readFile(manifest, 'utf8'))
      assert.ok(local.injected.includes(localUptime))
      assert.ok(!local.injected.includes(hostedUptime))
      const httpWebhook = '@molecule/api-webhook-http'
      const queuedWebhook = '@molecule/api-webhook-queue'
      await run(['add', httpWebhook, '--inject'], project)
      await assert.rejects(run(['add', queuedWebhook, '--inject'], project))
      await run(['swap', queuedWebhook, '--replace', httpWebhook], project)
      const webhook = JSON.parse(await readFile(manifest, 'utf8'))
      assert.ok(webhook.injected.includes(queuedWebhook))
      assert.ok(!webhook.injected.includes(httpWebhook))
      const tesseract = '@molecule/api-ocr-tesseract'
      const textract = '@molecule/api-ocr-textract'
      await run(['add', tesseract, '--inject'], project)
      await assert.rejects(run(['add', textract, '--inject'], project))
      await run(['swap', textract, '--replace', tesseract], project)
      await run(['swap', tesseract, '--replace', textract], project)
      const ocr = JSON.parse(await readFile(manifest, 'utf8'))
      assert.ok(ocr.injected.includes(tesseract))
      assert.ok(!ocr.injected.includes(textract))
      await assert.rejects(run(['add', vectorPgvector, '--inject'], project))
      await run(['add', vectorMemory, '--inject'], project)
      const vectorActive = chroma ? vectorChroma : vectorMemory
      if (chroma) {
        await assert.rejects(run(['add', vectorChroma, '--inject'], project))
        await run(['swap', vectorChroma, '--replace', vectorMemory], project)
      }
      if (fullStack) {
        await run(['swap', auditFile, '--replace', auditDatabase], project)
        const auditSwapped = JSON.parse(await readFile(manifest, 'utf8'))
        assert.ok(auditSwapped.injected.includes(auditFile))
        assert.ok(!auditSwapped.injected.includes(auditDatabase))
        assert.equal(auditSwapped.database, sqlite)
        frontendUnitFailure = await checkFrontendUnit(join(project, 'app'), root).catch(
          (error) => error,
        )
      }
      const sqliteCredential = `sqlite://rust-${shape}.sqlite3`
      const sqliteEnv = await verify(project, sqliteCredential, 'sqlite', fullStack, {
        cache,
        queue,
      })
      await run(['swap', smsVonage, '--replace', smsTwilio], project)
      const smsSwapped = JSON.parse(await readFile(manifest, 'utf8'))
      assert.ok(smsSwapped.injected.includes(smsVonage))
      assert.ok(!smsSwapped.injected.includes(smsTwilio))
      assert.equal(smsSwapped.database, sqlite)
      console.log(
        `${shape}: SQLite scaffold commands, readiness, published-client auth and injected resource checks passed, including property publication and room-type administration.`,
      )
      if (cache) {
        await swapCache(project, manifest, memcachedCache, cache)
        await checkMemcached(project, sqliteEnv)
        cache = memcachedCache
        console.log('The standalone Rust scaffold swapped to live Docker Memcached.')
      }
      if (!fullStack && queueRabbit) {
        await swapQueue(project, manifest, rabbitQueue, queue)
        queue = rabbitQueue
        await checkQueue(project, sqliteEnv, rabbitQueue)
        console.log('The standalone Rust scaffold swapped to live Docker RabbitMQ.')
      }
      if (!fullStack) {
        await assert.rejects(run(['add', secretsDoppler, '--inject'], project))
        let active = secretsEnv
        for (const candidate of [secretsDoppler, secretsMolecule, secretsEnv]) {
          await run(['swap', candidate, '--replace', active], project)
          const state = JSON.parse(await readFile(manifest, 'utf8'))
          assert.deepEqual(
            state.injected.filter((name) =>
              [secretsDoppler, secretsMolecule, secretsEnv].includes(name),
            ),
            [candidate],
          )
          active = candidate
        }
        console.log(
          'The standalone Rust scaffold swapped between environment, Doppler, and Molecule secrets.',
        )
        const sqs = await startSqsFixture()
        try {
          await swapQueue(project, manifest, sqsQueue, queue)
          await checkQueue(project, sqliteEnv, sqsQueue, sqs.env)
          sqs.assertDelivered()
          await swapQueue(project, manifest, queue, sqsQueue)
          console.log(
            'The standalone Rust scaffold created and retired an isolated SQS fixture queue.',
          )
        } finally {
          await sqs.close()
        }
        await assert.rejects(run(['add', fxRatesOpenExchange, '--inject'], project))
        await run(['swap', fxRatesOpenExchange, '--replace', fxRatesEcb], project)
        const ratesState = JSON.parse(await readFile(manifest, 'utf8'))
        assert.ok(ratesState.injected.includes(fxRatesOpenExchange))
        assert.ok(!ratesState.injected.includes(fxRatesEcb))
        const beforeEmail = await readFile(manifest, 'utf8')
        try {
          await run(['add', emailMailgun, '--inject'], project)
          const mailgun = JSON.parse(await readFile(manifest, 'utf8'))
          assert.ok(mailgun.injected.includes(emailMailgun))
          await assert.rejects(run(['add', emailSendGrid, '--inject'], project))
          await run(['swap', emailSendGrid, '--replace', emailMailgun], project)
          const email = JSON.parse(await readFile(manifest, 'utf8'))
          assert.ok(email.injected.includes(emailSendGrid))
          assert.ok(!email.injected.includes(emailMailgun))
          const report = JSON.parse(
            await run(['check', '--steps', 'unit', '--json'], project, {
              ...sqliteEnv,
              MOLECULE_RUST_TEST_CACHE: '',
              MOLECULE_RUST_TEST_QUEUE: '',
              MOLECULE_RUST_TEST_SEARCH: '',
            }),
          )
          assert.equal(report.ok, true)
          const unit = report.results.find(
            ({ kind, status }) => kind === 'unit' && status === 'passed',
          )
          assert.ok(unit?.logPath)
          const log = await readFile(unit.logPath, 'utf8')
          assert.match(
            log,
            /test molecule::tests::injected_open_exchange_rates_use_scoped_configuration \.\.\. ok/,
          )
          assert.match(
            log,
            /test molecule::tests::email_bonds_only_one_provider_from_scoped_secrets \.\.\. ok/,
          )
        } finally {
          await writeFile(manifest, beforeEmail)
        }
        const beforeAnalytics = await readFile(manifest, 'utf8')
        try {
          await run(['add', analyticsMixpanel, '--inject'], project)
          await assert.rejects(run(['add', analyticsAxiom, '--inject'], project))
          await run(['swap', analyticsPostHog, '--replace', analyticsMixpanel], project)
          const { injected } = JSON.parse(await readFile(manifest, 'utf8'))
          assert.deepEqual(
            injected.filter((item) =>
              [analyticsAxiom, analyticsMixpanel, analyticsPostHog].includes(item),
            ),
            [analyticsPostHog],
          )
        } finally {
          await writeFile(manifest, beforeAnalytics)
        }
        await run(['swap', fxRatesEcb, '--replace', fxRatesOpenExchange], project)
        console.log('The standalone Rust scaffold swapped between ECB and Open Exchange Rates.')
        console.log('The standalone Rust scaffold swapped between Mailgun and SendGrid.')
        console.log('The standalone Rust scaffold swapped between Mixpanel and PostHog.')
      }
      if (connection) {
        await run(['swap', postgres, '--replace', sqlite], project)
        await run(['swap', vectorPgvector, '--replace', vectorActive], project)
        await assert.rejects(run(['swap', sqlite, '--replace', postgres], project))
        if (queueRedis) {
          await swapQueue(project, manifest, redisQueue, queue)
          queue = redisQueue
        }
        if (cache && cacheRedis) {
          await swapCache(project, manifest, redisCache, cache)
          cache = redisCache
        }
        if (typesense) {
          await assert.rejects(run(['add', searchTypesense, '--inject'], project))
          await run(['swap', searchTypesense, '--replace', searchMeilisearch], project)
        }
        const swapped = JSON.parse(await readFile(manifest, 'utf8'))
        assert.equal(swapped.database, postgres)
        assert.ok(swapped.injected.includes(vectorPgvector))
        assert.ok(!swapped.injected.includes(vectorActive))
        if (typesense) {
          assert.ok(swapped.injected.includes(searchTypesense))
          assert.ok(!swapped.injected.includes(searchMeilisearch))
        }
        for (const component of reinjectedResources) {
          assert.ok(
            swapped.injected.includes(
              fullStack && component === auditDatabase ? auditFile : component,
            ),
          )
        }
        if (fullStack) {
          await verify(project, connection.href, 'postgresql', fullStack, { queue })
        } else {
          const startup = wiring.indexOf('pub async fn run()')
          const provision = wiring.indexOf('Postgres::open_for_migrations_with_settings(', startup)
          const listener = wiring.indexOf('TcpListener::bind(address)', startup)
          assert.ok(startup >= 0 && provision > startup && listener > provision)
          await withUnprovisionedPostgres(connection, (target, assertDatabaseAbsent) =>
            verify(project, target, 'postgresql', fullStack, {
              assertDatabaseAbsent,
              cache,
              queue,
            }),
          )
          console.log(
            'The standalone Rust scaffold provisioned an absent PostgreSQL database and applied its startup migration.',
          )
          if (cache === redisCache)
            console.log('The standalone Rust scaffold swapped from Memcached to live Docker Redis.')
        }
        console.log(
          `${shape}: PostgreSQL scaffold commands, readiness, published-client auth and injected resource checks passed, including property publication and room-type administration.`,
        )
      }
    }
    console.log('Wiki space validation and default Resource Share access checks passed.')
    console.log('Course and Device Auth Token passed injection, build and startup checks.')
    if (browser) {
      assert.deepEqual(
        browserCases.map(({ database }) => database),
        ['sqlite', 'postgresql'],
      )
      const receipt = {
        schemaVersion: 1,
        mode: 'client-e2e',
        framework: 'react',
        appServer: 'vite',
        apiServer: 'axum',
        playwrightVersion: require('@playwright/test/package.json').version,
        meilisearchHealth: 'passed',
        cases: browserCases,
      }
      const output = process.env.MOLECULE_RUST_BROWSER_RECEIPT
      if (output)
        await writeFile(output, JSON.stringify(receipt, null, 2) + '\n', {
          mode: 0o600,
          flag: 'wx',
        })
    }
    if (frontendUnitFailure) throw frontendUnitFailure
  } finally {
    try {
      await oauth?.close()
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  }
}

/** Run generated frontend units before either database case starts its services. */
async function checkFrontendUnit(app, root) {
  const command = ['check', '--steps', 'unit', '--json']
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    TMPDIR: root,
    CI: '1',
    NODE_ENV: 'test',
    VITEST_MAX_WORKERS: '1',
  }
  const outcome = await execa(process.execPath, [cli, ...command], {
    cwd: app,
    env,
    extendEnv: false,
    reject: false,
  })
  let check
  try {
    check = JSON.parse(outcome.stdout)
  } catch (_error) {
    // eslint-disable-next-line preserve-caught-error -- JSON parser errors can include subprocess output.
    throw new Error('The isolated Rust frontend unit check did not produce a report.')
  }
  const unitResult = check.results.find(({ kind }) => kind === 'unit')
  const summary = unitResult?.summary ?? ''
  const tally = /^Tests (\d+) passed \(\d+\)$/.exec(summary)
  if (
    !outcome.failed &&
    check.ok === true &&
    unitResult?.status === 'passed' &&
    tally &&
    Number(tally[1]) >= 2
  ) {
    console.log(
      `The generated React frontend passed its isolated mlcl check unit stage. ${summary}.`,
    )
    return
  }
  const failures = await failedChecks(check)
  const diagnostics = await inspectFrontendUnit(app, root, env)
  throw new Error(
    `The isolated Rust frontend unit check failed (${failures.join(', ') || 'no passing test'}). ${diagnostics}`,
  )
}

/** Compare the failed CLI invocation with the generated package's own test script. */
async function inspectFrontendUnit(app, root, env) {
  const report = join(root, 'rust-frontend-unit.json')
  const result = await execa(
    'npm',
    ['run', 'test', '--', '--reporter=json', '--outputFile', report],
    { cwd: app, env, extendEnv: false, reject: false, timeout: 45_000 },
  )
  const counts = await readFile(report, 'utf8')
    .then((raw) => JSON.parse(raw))
    .catch(() => null)
  if (counts) {
    const tests = ['numPassedTests', 'numFailedTests', 'numTotalTests'].map((key) =>
      Number.isSafeInteger(counts[key]) ? counts[key] : 0,
    )
    const suites = (Array.isArray(counts.testResults) ? counts.testResults : []).map((suite) => {
      const path = typeof suite.name === 'string' ? relative(app, suite.name) : ''
      const file = /^(?:[\w-]+\/)*[\w.-]+\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path)
        ? path
        : 'unidentified suite'
      if (suite.status === 'passed') return `${file} passed`
      const failures = (suite.assertionResults ?? [])
        .filter(({ status }) => status === 'failed')
        .map(({ failureMessages }) =>
          Array.isArray(failureMessages) ? failureMessages.join('\n') : '',
        )
      const errors = [suite.message, ...failures].join('\n')
      const categories = [
        [
          'configuration',
          /configuration|config(?:ure|ured)|environment variable|secret.*required/i,
        ],
        ['test assertion', /AssertionError|expected .+ to (?:be|equal|match)/i],
        ['module resolution', /cannot find|failed to resolve|ERR_MODULE_NOT_FOUND/i],
        ['request failure', /failed to fetch|network error|connection refused|timed out/i],
        ['browser runtime', /window|document|localStorage|ResizeObserver|matchMedia/i],
        ['runner timeout', /Test timed out|Hook timed out|exceeded the timeout/i],
        ['missing permission', /not permitted|permission denied|EACCES/i],
      ].flatMap(([label, pattern]) => (pattern.test(errors) ? [label] : []))
      return `${file} failed${categories.length ? ` (${categories.join(', ')})` : ''}`
    })
    return `The package test reported ${tests[0]} passing and ${tests[1]} failing tests out of ${tests[2]}.${suites.length ? ` Suites ${suites.join(', ')}.` : ''}`
  }
  const output = stripVTControlCharacters(`${result.stdout}\n${result.stderr}`)
  const codes = [
    'ELIFECYCLE',
    'ENOENT',
    'ENOSPC',
    'EACCES',
    'ERR_MODULE_NOT_FOUND',
    'ERR_REQUIRE_ESM',
    'ERR_DLOPEN_FAILED',
    'ERR_PACKAGE_PATH_NOT_EXPORTED',
  ].filter((code) => new RegExp(`\\b${code}\\b`).test(output))
  if (/operation not permitted|read-only file system|no space left on device/i.test(output))
    codes.push('filesystem access')
  if (/cannot find module|could not resolve|missing dependency/i.test(output))
    codes.push('module resolution')
  if (/native binding|shared object file|invalid ELF header/i.test(output))
    codes.push('native dependency')
  if (/killed|segmentation fault|out of memory/i.test(output)) codes.push('process terminated')
  if (result.timedOut) codes.push('timeout')
  return `The package test exited with status ${result.exitCode ?? 'unknown'} without a Vitest report${codes.length > 0 ? ` (${codes.join(', ')})` : ''}.`
}

/** The generated server is the only process allowed to create this fixture database. */
async function withUnprovisionedPostgres(connection, verify) {
  const name = `rust-provision-${randomUUID()}`
  const target = new URL(connection)
  target.pathname = `/${name}`
  const pool = createPool({
    connectionString: connection.href,
    connectionTimeoutMillis: 5_000,
    max: 1,
  })
  const query = async (text, values) => {
    try {
      return await pool.query(text, values)
    } catch (_error) {
      // eslint-disable-next-line preserve-caught-error -- Driver errors may contain connection credentials.
      throw new Error('Could not inspect or clean up the isolated PostgreSQL provisioning fixture.')
    }
  }
  const exists = async () => {
    const { rows } = await query(
      'SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS present',
      [name],
    )
    assert.equal(typeof rows[0]?.present, 'boolean')
    return rows[0].present
  }
  const assertDatabaseAbsent = async () => {
    assert.equal(
      await exists(),
      false,
      'The isolated PostgreSQL target must be absent before startup.',
    )
  }
  try {
    await assertDatabaseAbsent()
    try {
      await verify(target.href, assertDatabaseAbsent)
      assert.equal(await exists(), true, 'The generated Rust server must provision its database.')
    } finally {
      await query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
      assert.equal(
        await exists(),
        false,
        'The isolated PostgreSQL provisioning fixture must be removed.',
      )
    }
  } finally {
    await pool.end().catch(() => {
      throw new Error('Could not close the PostgreSQL provisioning fixture connection.')
    })
  }
}

/** Scope service probes to the local containers provisioned for this run. */
function localService(name, protocol) {
  const endpoint = URL.parse(process.env[name] ?? '')
  const protocols = Array.isArray(protocol) ? protocol : [protocol]
  assert.ok(
    endpoint &&
      protocols.includes(endpoint.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname),
    `${name} must point to a local ${protocols.map((value) => value.slice(0, -1)).join(' or ')} service.`,
  )
  return endpoint
}

function localMemcachedServers() {
  const configured = process.env.MOLECULE_TEST_MEMCACHED_SERVERS
  if (!configured) return undefined
  const servers = configured.split(',').map((server) => server.trim())
  assert.ok(
    servers.every((server) => {
      const address = /^(?:127\.0\.0\.1|localhost|\[::1\]):([1-9]\d{0,4})$/.exec(server)
      return address && Number(address[1]) <= 65_535
    }),
    'MOLECULE_TEST_MEMCACHED_SERVERS must contain loopback host:port addresses.',
  )
  return servers.join(',')
}

async function verifyCacheUnit(results) {
  const unit = results.find(({ kind, status }) => kind === 'unit' && status === 'passed')
  assert.ok(unit?.logPath, 'The generated cache provider must run a unit check.')
  const output = await readFile(unit.logPath, 'utf8')
  assert.ok(
    /test molecule::tests::injected_cache_provider_reads_writes_and_invalidates_tags \.\.\. ok/.test(
      output,
    ),
    'The generated cache provider must pass its live read, write and invalidation check.',
  )
}

async function verifyQueueUnit(results) {
  const unit = results.find(({ kind, status }) => kind === 'unit' && status === 'passed')
  assert.ok(unit?.logPath, 'The generated queue provider must run a unit check.')
  const output = await readFile(unit.logPath, 'utf8')
  assert.ok(
    /test molecule::tests::injected_queue_provider_delivers_and_acknowledges_a_message \.\.\. ok/.test(
      output,
    ),
    'The generated queue provider must pass a message delivery and acknowledgment check.',
  )
}

async function verifyCacheReadiness(url) {
  const endpoint = URL.parse(url)
  assert.ok(
    endpoint?.protocol === 'http:' &&
      endpoint.hostname === '127.0.0.1' &&
      endpoint.pathname === '/health/ready' &&
      !endpoint.username &&
      !endpoint.password &&
      !endpoint.search &&
      !endpoint.hash,
    'The cache readiness probe must target the scaffold loopback server.',
  )
  await waitForOK(endpoint, 'Rust cache scaffold')
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(5_000),
    redirect: 'manual',
  })
  assert.ok(response.ok, 'The cache provider scaffold must be ready.')
  const report = await response.json()
  const cache = report?.checks?.find(({ name }) => name === 'cache')
  assert.equal(cache?.ok, true, 'The installed cache provider must pass its readiness probe.')
  assert.equal(cache?.critical, false, 'The cache readiness probe must remain noncritical.')
}

/** Wait for the real response code, including through the Vite readiness proxy. */
async function waitForOK(url, service) {
  const deadline = Date.now() + 30_000
  do {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(1_000),
      redirect: 'manual',
    }).catch(() => undefined)
    if (response?.ok) return
    await delay(250)
  } while (Date.now() < deadline)
  throw new Error(`${service} did not become ready.`)
}

async function readBrowserResult(path) {
  const data = await readFile(path, 'utf8').catch(() => undefined)
  return data === undefined ? undefined : JSON.parse(data)
}

/** Run the generated workspace's full suite and keep only allowlisted test results. */
async function verifyBrowserProject(output) {
  const reportPath = `${output}.report`
  const writeResult = (result) =>
    writeFile(output, JSON.stringify(result), { mode: 0o600, flag: 'wx' })
  try {
    await waitForOK(new URL('/', process.env.APP_BASE), 'Vite')
    await waitForOK(new URL('/health/ready', process.env.APP_BASE), 'Axum through Vite')
  } catch (error) {
    await writeResult({ failure: error.message })
    process.exitCode = 1
    return
  }
  const run = await execa(
    'npm',
    ['--silent', 'run', 'test:e2e', '--', '--reporter=json', '--workers=2', '--retries=0'],
    {
      env: { PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath },
      reject: false,
    },
  )
  const report = await readBrowserResult(reportPath)
  function rustJourney(suite) {
    if (suite.file === 'rust-auth.spec.ts') {
      const spec = suite.specs?.find(
        ({ title }) => title === 'Rust auth and profile survive a browser reload',
      )
      if (spec) return spec.tests.find(({ projectName }) => projectName === 'chromium')
    }
    for (const child of suite.suites ?? []) {
      const test = rustJourney(child)
      if (test) return test
    }
  }
  const test = rustJourney({ suites: report?.suites })
  const result = test?.results?.[0]
  const attachment = result?.attachments?.find(({ name }) => name === 'chromium-version')
  const browserVersion = Buffer.from(attachment?.body ?? '', 'base64').toString('utf8')
  const commentStep = 'Exercise injected comment CRUD and rate limiting from Chromium'
  const realtimeStep = 'Observe shared realtime presence through the Vite WebSocket'
  const renewalStep = 'Renew an aged session through Chromium cookies'
  const commentsPassed = result?.steps?.some(({ title, error }) => title === commentStep && !error)
  const realtimePassed = result?.steps?.some(({ title, error }) => title === realtimeStep && !error)
  const renewalPassed = result?.steps?.some(({ title, error }) => title === renewalStep && !error)
  if (
    run.failed ||
    !report ||
    report.stats.unexpected !== 0 ||
    report.stats.flaky !== 0 ||
    test?.status !== 'expected' ||
    result?.status !== 'passed' ||
    !commentsPassed ||
    !realtimePassed ||
    !renewalPassed ||
    !/^\d+\.\d+\.\d+\.\d+$/.test(browserVersion)
  ) {
    const allowedSteps = [
      'Register through the signup page',
      'Restore the live session on a document reload',
      renewalStep,
      'Edit and reload the profile settings',
      'Change the password and keep the active browser session',
      commentStep,
      realtimeStep,
      'Sign out and clear the browser session',
      'Require sign-in after browsing to private routes',
      'Reject an incorrect password on the login page',
      'Sign in with the updated password',
    ]
    const step = result?.steps?.find(({ title, error }) => error && allowedSteps.includes(title))
    const message =
      typeof step?.error?.message === 'string' ? stripVTControlCharacters(step.error.message) : ''
    const statusMismatch = /Expected:\s*(\d{3})\s+Received:\s*(\d{3})\b/.exec(message)
    const checks = [
      'Sign-out response',
      'Sign-out clears the session cookie',
      'Redirect after sign-out',
      'No cookie after sign-out',
      'Private settings redirect',
      'Settings redirect renders login',
      'Private home redirect',
      'Home redirect renders login',
      'Incorrect password alert',
      'No cookie after incorrect password',
      'Redirect after correct password',
      'Profile after correct password',
      'Cookie after correct password',
    ]
    const check = checks.find((label) => message.includes(label))
    const reason = statusMismatch
      ? ` (expected HTTP ${statusMismatch[1]}, received ${statusMismatch[2]})`
      : [check, /\b(?:timed out|timeout(?:error|:?\s+\d+ms))\b/i.test(message) ? 'timeout' : '']
          .filter(Boolean)
          .map((item) => ` (${item})`)
          .join('')
    await writeResult({
      failure: step
        ? `${step.title}${reason}`
        : 'the generated Playwright suite did not produce a passing Chromium journey',
    })
    process.exitCode = 1
    return
  }
  await writeResult({
    browser: 'chromium',
    browserVersion,
    passed: report.stats.expected,
    failed: report.stats.unexpected,
    uncaughtPageErrors: 0,
    unexpectedApiServerErrors: 0,
    redisCommentCrud: 'passed',
    realtimePresence: 'passed',
    sessionRenewal: 'passed',
    authJourney: 'passed',
  })
}

function shellWord(value) {
  return `'${value.replaceAll("'", "'\\''")}'`
}

/** Generate a code from the current test account's authenticator enrollment. */
function authenticatorCode(secret, seconds) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let value = 0
  let bits = 0
  const bytes = []
  for (const character of secret.replace(/=+$/, '')) {
    const digit = alphabet.indexOf(character)
    assert.ok(digit >= 0)
    value = (value << 5) | digit
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push((value >>> bits) & 255)
    }
  }
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(seconds / 30)))
  const mac = createHmac('sha1', Buffer.from(bytes)).update(counter).digest()
  const value31 = mac.readUInt32BE(mac[mac.length - 1] & 15) & 0x7fffffff
  return String(value31 % 1_000_000).padStart(6, '0')
}

function roomTypeFixtureAccount() {
  const username = process.env.MOLECULE_RUST_FIXTURE_ROOM_ADMIN
  const password = process.env.MOLECULE_RUST_FIXTURE_ROOM_PASSWORD
  assert.ok(username?.startsWith('rust-') && password?.length >= 24)
  return { username, email: `${username}@example.test`, password }
}

async function verifyRoomTypeAdmin(baseURL, client) {
  const { username, email, password } = roomTypeFixtureAccount()
  const { user } = await client.login({ email, password })
  assert.ok(user.id === process.env.MOLECULE_ROOM_TYPE_ADMIN_USER_IDS)
  const token = client.getAccessToken()
  assert.ok(typeof token === 'string' && token.length > 0)
  const request = (path, method, data, authenticated = true) =>
    fetch(`${baseURL}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(authenticated ? { authorization: `Bearer ${token}` } : {}),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    })
  const draft = {
    propertyId: `${username}-property`,
    name: `${username}-room`,
    capacity: 4,
    baseRateCents: 12345,
    currency: 'USD',
    totalUnits: 7,
    amenities: ['rust-wifi'],
    photos: ['https://example.test/rust-room.jpg'],
    description: 'Rust room-type fixture',
    metadata: { fixture: 'rust-room-type' },
  }
  const invalid = await request(roomTypePath, 'POST', { ...draft, baseRateCents: -1 })
  assert.equal(invalid.status, 400)
  assert.equal((await invalid.json()).errorKey, 'roomType.error.invalidRate')
  const first = await request(roomTypePath, 'POST', draft)
  assert.equal(first.status, 201)
  const room = await first.json()
  assert.deepEqual(room, {
    ...draft,
    id: room.id,
    active: true,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  })
  assert.ok(Number.isFinite(Date.parse(room.createdAt)))
  assert.ok(Number.isFinite(Date.parse(room.updatedAt)))
  const second = await request(roomTypePath, 'POST', {
    ...draft,
    name: `${draft.name}-larger`,
    capacity: 8,
    active: false,
  })
  assert.equal(second.status, 201)
  const larger = await second.json()
  assert.equal(larger.active, false)
  const list = `${roomTypePath}?propertyId=${encodeURIComponent(draft.propertyId)}`
  const active = await request(`${list}&activeOnly=`, 'GET', undefined, false)
  assert.equal(active.status, 200)
  assert.deepEqual(await active.json(), { data: [room], total: 1, page: 1, limit: 20 })
  const firstPage = await request(`${list}&activeOnly=false&limit=1`, 'GET', undefined, false)
  assert.equal(firstPage.status, 200)
  assert.deepEqual(await firstPage.json(), { data: [larger], total: 2, page: 1, limit: 1 })
  const secondPage = await request(`${list}&page=2&limit=1`, 'GET', undefined, false)
  assert.equal(secondPage.status, 200)
  assert.deepEqual(await secondPage.json(), { data: [room], total: 2, page: 2, limit: 1 })
  const minimum = await request(`${list}&minCapacity=5`, 'GET', undefined, false)
  assert.equal(minimum.status, 200)
  assert.deepEqual(await minimum.json(), { data: [larger], total: 1, page: 1, limit: 20 })
  const path = `${roomTypePath}/${room.id}`
  const updated = await request(path, 'PATCH', {
    active: false,
    totalUnits: 6,
    description: null,
    metadata: null,
    propertyId: `${username}-ignored`,
  })
  assert.equal(updated.status, 200)
  const saved = await updated.json()
  assert.equal(saved.active, false)
  assert.equal(saved.totalUnits, 6)
  assert.equal(saved.propertyId, draft.propertyId)
  assert.ok(!Object.hasOwn(saved, 'description') && !Object.hasOwn(saved, 'metadata'))
  const published = await request(path, 'GET', undefined, false)
  assert.equal(published.status, 200)
  assert.deepEqual(await published.json(), saved)
  assert.equal((await request(path, 'DELETE')).status, 204)
  const missing = await request(path, 'GET', undefined, false)
  assert.equal(missing.status, 404)
  assert.equal((await missing.json()).errorKey, 'roomType.error.notFound')
  assert.equal((await request(`${roomTypePath}/${larger.id}`, 'DELETE')).status, 204)
  await client.logout()
}

async function verifyGradeAdmin(baseURL, client, clientOptions) {
  const { email, password } = roomTypeFixtureAccount()
  const { user: admin } = await client.login({ email, password })
  assert.ok(admin.id === process.env.MOLECULE_GRADE_ADMIN_USER_IDS)
  const student = createJWTAuthClient(clientOptions)
  const outsider = createJWTAuthClient(clientOptions)
  const register = async (actor) => {
    const username = `rust-${randomUUID()}`
    const { user } = await actor.register({
      username,
      email: `${username}@example.test`,
      password: randomUUID(),
    })
    return user.id
  }
  const requestAs = (actor, path, method = 'GET', data) => {
    const token = actor.getAccessToken()
    assert.ok(typeof token === 'string' && token.length > 0)
    return fetch(`${baseURL}${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    })
  }

  try {
    const userId = await register(student)
    const outsiderId = await register(outsider)
    const enrollmentId = randomUUID()
    const courseId = randomUUID()
    const draft = {
      userId,
      enrollmentId,
      assignmentId: randomUUID(),
      courseId,
      scorePoints: 75,
      maxPoints: 100,
      comment: 'rust-grade-feedback',
    }
    const created = await requestAs(client, '/grades', 'POST', draft)
    assert.equal(created.status, 201)
    const grade = await created.json()
    assert.deepEqual(grade, {
      ...draft,
      id: grade.id,
      letter: null,
      postedAt: grade.createdAt,
      createdAt: grade.createdAt,
      updatedAt: grade.updatedAt,
    })
    assert.ok(Number.isFinite(Date.parse(grade.createdAt)))

    const gradePath = `/grades/${grade.id}`
    const gpaPath = `/users/${userId}/gpa`
    const transcriptPath = `/users/${userId}/transcript`
    for (const [path, expected] of [
      [gradePath, grade],
      [gpaPath, { userId, gpa: 2, courseCount: 1 }],
      [
        transcriptPath,
        {
          userId,
          lines: [{ courseId, enrollmentId, averagePercent: 75, letter: 'C', gradeCount: 1 }],
          gpa: 2,
        },
      ],
    ]) {
      const owner = await requestAs(student, path)
      assert.equal(owner.status, 200)
      assert.deepEqual(await owner.json(), expected)
      const denied = await requestAs(outsider, path)
      assert.equal(denied.status, 403)
      assert.equal((await denied.json()).errorKey, 'grade.error.forbidden')
    }
    const ownGrades = await requestAs(student, `/grades?userId=${outsiderId}&perPage=1`)
    assert.equal(ownGrades.status, 200)
    assert.deepEqual(await ownGrades.json(), { data: [grade], page: 1, perPage: 1 })
    const hiddenGrades = await requestAs(outsider, `/grades?userId=${userId}&perPage=1`)
    assert.equal(hiddenGrades.status, 200)
    assert.deepEqual(await hiddenGrades.json(), { data: [], page: 1, perPage: 1 })
    const deniedUpdate = await requestAs(student, gradePath, 'PATCH', { scorePoints: 100 })
    assert.equal(deniedUpdate.status, 403)
    assert.equal((await deniedUpdate.json()).errorKey, 'grade.error.forbidden')
    assert.equal((await requestAs(client, gradePath, 'DELETE')).status, 204)
    const emptyGpa = await requestAs(student, gpaPath)
    assert.equal(emptyGpa.status, 404)
    assert.equal((await emptyGpa.json()).errorKey, 'grade.error.noGrades')

    await student.logout()
    await outsider.logout()
    await client.logout()
  } finally {
    student.destroy()
    outsider.destroy()
  }
}

async function verifyInventoryLifecycle({
  operator,
  customer,
  outsider,
  product,
  username,
  userId,
}) {
  const stock = `/inventory/${product.id}`
  const initial = { type: 'set', quantity: 20, reason: 'rust-scaffold-inventory' }
  const adjusted = await operator(stock, 'PUT', initial)
  assert.equal(adjusted.status, 200)
  const expected = {
    productId: product.id,
    available: 20,
    reserved: 0,
    total: 20,
    lowStockThreshold: 10,
    isLowStock: false,
  }
  assert.deepEqual(await adjusted.json(), expected)

  const input = { quantity: 13, orderId: `${username}-reserve` }
  const response = await customer(`${stock}/reserve`, 'POST', input)
  assert.equal(response.status, 201)
  const reservation = await response.json()
  assert.equal(reservation.productId, product.id)
  assert.equal(reservation.userId, userId)
  assert.equal(reservation.quantity, input.quantity)
  assert.equal(reservation.orderId, input.orderId)
  assert.ok(Number.isFinite(Date.parse(reservation.createdAt)))
  const held = await customer(stock)
  assert.equal(held.status, 200)
  assert.deepEqual(await held.json(), { ...expected, available: 7, reserved: 13, isLowStock: true })
  const insufficient = await customer(`${stock}/reserve`, 'POST', { ...input, quantity: 8 })
  assert.equal(insufficient.status, 409)
  assert.equal((await insufficient.json()).errorKey, 'inventory.error.insufficientAvailable')

  const confirm = `/inventory/reservations/${reservation.id}/confirm`
  const denied = await outsider(confirm, 'POST')
  assert.equal(denied.status, 403)
  assert.equal((await denied.json()).errorKey, 'inventory.error.reservationForbidden')
  assert.equal((await customer(confirm, 'POST')).status, 204)
  const remaining = await customer(stock)
  assert.equal(remaining.status, 200)
  assert.deepEqual(await remaining.json(), {
    ...expected,
    available: 7,
    total: 7,
    isLowStock: true,
  })

  const movements = await customer(`${stock}/movements?page=1&limit=3`)
  assert.equal(movements.status, 200)
  const { data, total, page, limit } = await movements.json()
  assert.deepEqual({ total, page, limit }, { total: 3, page: 1, limit: 3 })
  for (const movement of data) {
    assert.equal(movement.productId, product.id)
    assert.ok(Number.isFinite(Date.parse(movement.createdAt)))
  }
  assert.deepEqual(
    Object.fromEntries(
      data.map(({ type, quantity, reason, referenceId }) => [
        type,
        { quantity, reason, referenceId },
      ]),
    ),
    {
      adjustment: { quantity: 20, reason: initial.reason, referenceId: undefined },
      reservation: { quantity: -13, reason: undefined, referenceId: input.orderId },
      confirmation: { quantity: -13, reason: undefined, referenceId: reservation.id },
    },
  )
}

async function verifyOrderLifecycle({ operator, customer, product, userId }) {
  const orders = '/orders'
  const item = { productId: product.id, name: product.name, price: 0.01, quantity: 3 }
  const charges = { tax: 0.11, shipping: 0.09, discount: 0.05 }
  const created = await customer(orders, 'POST', { items: [item], ...charges })
  assert.equal(created.status, 201)
  const order = await created.json()
  assert.equal(order.userId, userId)
  assert.equal(order.status, 'pending')
  assert.equal(order.items.length, 1)
  assert.deepEqual(order.items[0], { ...item, id: order.items[0].id, price: product.price })
  assert.deepEqual(
    {
      subtotal: order.subtotal,
      total: order.total,
      tax: order.tax,
      shipping: order.shipping,
      discount: order.discount,
    },
    { subtotal: 57, total: 57.15, ...charges },
  )
  const path = `${orders}/${order.id}`
  const history = `${path}/history`
  const cancel = `${path}/cancel`
  const owned = await customer(path)
  assert.equal(owned.status, 200)
  assert.deepEqual(await owned.json(), order)
  const pending = await customer(`${orders}?status=pending&page=1&limit=1`)
  assert.equal(pending.status, 200)
  assert.deepEqual(await pending.json(), { data: [order], total: 1, page: 1, limit: 1 })
  for (const [deniedPath, method] of [
    [path, 'GET'],
    [history, 'GET'],
    [cancel, 'POST'],
  ]) {
    const denied = await operator(deniedPath, method)
    assert.equal(denied.status, 403)
    assert.equal((await denied.json()).errorKey, 'order.error.forbidden')
  }
  const merchant = await operator(`${path}/status`, 'PUT', { status: 'confirmed' })
  assert.equal(merchant.status, 403)
  assert.equal((await merchant.json()).errorKey, 'order.error.merchantForbidden')

  const reason = 'rust-scaffold-order-cancelled'
  const cancelled = await customer(cancel, 'POST', { reason })
  assert.equal(cancelled.status, 200)
  const result = await cancelled.json()
  assert.deepEqual(result, { ...order, status: 'cancelled', updatedAt: result.updatedAt })
  const events = await customer(history)
  assert.equal(events.status, 200)
  const timeline = await events.json()
  assert.deepEqual(
    timeline.map(({ status, metadata }) => ({ status, metadata })),
    [
      { status: 'pending', metadata: undefined },
      { status: 'cancelled', metadata: { reason } },
    ],
  )
  assert.ok(
    timeline.every(
      ({ orderId, createdAt }) => orderId === order.id && Number.isFinite(Date.parse(createdAt)),
    ),
  )
}

async function verifyInventoryOrderAdmin(baseURL, client, clientOptions) {
  const { username, email, password } = roomTypeFixtureAccount()
  const { user: admin } = await client.login({ email, password })
  assert.ok(admin.id === process.env.MOLECULE_INVENTORY_ADMIN_USER_IDS)
  assert.ok(admin.id === process.env.MOLECULE_PRODUCT_ADMIN_USER_IDS)
  const customer = createJWTAuthClient(clientOptions)
  const outsider = createJWTAuthClient(clientOptions)
  const register = async (actor) => {
    const name = `rust-${randomUUID()}`
    const { user } = await actor.register({
      username: name,
      email: `${name}@example.test`,
      password: randomUUID(),
    })
    return user.id
  }
  const as =
    (actor) =>
    (path, method = 'GET', data) => {
      const token = actor.getAccessToken()
      assert.ok(typeof token === 'string' && token.length > 0)
      return fetch(`${baseURL}${path}`, {
        method,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      })
    }
  try {
    const userId = await register(customer)
    await register(outsider)
    const operator = as(client)
    const name = `${username}-product`
    const response = await operator('/products', 'POST', { name, price: 19, status: 'active' })
    assert.equal(response.status, 201)
    const product = await response.json()
    assert.equal(product.name, name)
    assert.equal(product.price, 19)
    assert.equal(product.status, 'active')
    assert.ok(product.slug.startsWith('rust-'))
    const fixtures = {
      operator,
      customer: as(customer),
      outsider: as(outsider),
      product,
      username,
      userId,
    }
    await verifyInventoryLifecycle(fixtures)
    await verifyOrderLifecycle(fixtures)
    assert.equal((await operator(`/products/${product.id}`, 'DELETE')).status, 204)
    await customer.logout()
    await outsider.logout()
    await client.logout()
  } finally {
    customer.destroy()
    outsider.destroy()
  }
}

/** Exercise a running API with the version of the published client pinned by mlcl. */
async function verifyClient(endpoint, options) {
  if (!endpoint) throw new Error('Pass the local scaffold API base URL as the first argument.')
  const url = new URL(endpoint)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Use a loopback API base URL without credentials, a query, or a fragment.')
  }

  const baseURL = url.href.replace(/\/$/, '')
  const clientOptions = {
    baseURL,
    loginEndpoint: '/users/log-in',
    registerEndpoint: '/users',
    profileEndpoint: '/users/me',
    currentUserEndpoint: '/users/me',
    logoutEndpoint: '/users/logout',
    storage: 'memory',
  }
  const client = createJWTAuthClient(clientOptions)

  const username = `rust-${randomUUID()}`
  const email = `${username}@example.test`
  const password = randomUUID()
  let stranger
  let phase = 'registration'

  try {
    if (
      options.has('--room-type-admin') ||
      options.has('--grade-admin') ||
      options.has('--inventory-order-admin') ||
      options.has('--resource-locale')
    ) {
      if (options.has('--resource-locale')) {
        phase = 'injected resource locale'
        const response = await fetch(`${baseURL}/flags`)
        assert.equal(response.status, 401)
        assert.deepEqual(await response.json(), { error: 'Non autorisé.' })
      }
      if (options.has('--room-type-admin')) {
        phase = 'injected room-type inventory administration'
        await verifyRoomTypeAdmin(baseURL, client)
        console.log('Passed the authenticated room-type inventory contract against the local API.')
      }
      if (options.has('--grade-admin')) {
        phase = 'injected grade administration and student privacy'
        await verifyGradeAdmin(baseURL, client, clientOptions)
        console.log('Passed the authenticated grade contract against the local API.')
      }
      if (options.has('--inventory-order-admin')) {
        phase = 'injected catalog inventory and customer orders'
        await verifyInventoryOrderAdmin(baseURL, client, clientOptions)
        console.log('Passed the inventory and order contracts against the local API.')
      }
      return
    }
    const { user } = await client.register({ username, email, password })
    assert.equal(user.email, email)
    assert.ok(client.isAuthenticated())
    phase = 'profile update'
    assert.equal((await client.updateProfile({ name: username })).name, username)
    phase = 'logout'
    await client.logout()
    assert.equal(client.isAuthenticated(), false)

    phase = 'login'
    assert.equal((await client.login({ email, password })).user.id, user.id)
    phase = 'current device'
    const token = client.getAccessToken()
    assert.ok(typeof token === 'string' && token.length > 0)
    verifySigningContract(token)
    const headers = { authorization: `Bearer ${token}` }
    const devices = await fetch(`${baseURL}/devices`, { headers })
    assert.equal(devices.status, 200)
    assert.ok((await devices.json()).some((device) => device.isCurrent === true))

    phase = 'refresh'
    assert.equal((await client.refresh()).user.id, user.id)
    const refreshed = client.getAccessToken()
    assert.ok(typeof refreshed === 'string' && refreshed.length > 0)
    verifySigningContract(refreshed)
    const refreshedHeaders = { authorization: `Bearer ${refreshed}` }
    const profile = await fetch(`${baseURL}/users/me`, { headers: refreshedHeaders })
    assert.equal(profile.status, 200)
    const requestWithHeaders = (headers, path, method, data) =>
      fetch(`${baseURL}${path}`, {
        method,
        headers: { 'content-type': 'application/json', ...headers },
        ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      })
    const request = (path, method, data, authenticated = true) =>
      requestWithHeaders(authenticated ? refreshedHeaders : {}, path, method, data)
    const requestAsStranger = async (path, method, data) => {
      if (!stranger?.getAccessToken()) {
        stranger?.destroy()
        stranger = createJWTAuthClient(clientOptions)
        const strangerName = `rust-${randomUUID()}`
        await stranger.register({
          username: strangerName,
          email: `${strangerName}@example.test`,
          password: randomUUID(),
        })
      }
      const token = stranger.getAccessToken()
      assert.ok(typeof token === 'string' && token.length > 0)
      return requestWithHeaders({ authorization: `Bearer ${token}` }, path, method, data)
    }
    if (options.has('--address') || options.has('--resources')) {
      phase = 'injected address resource'
      const saved = await request('/addresses', 'POST', {
        label: username,
        recipientName: 'Rust recipient',
        line1: 'Test address',
        city: 'Fixture city',
        postalCode: '00000',
        countryIso: 'us',
      })
      assert.equal(saved.status, 201)
      const address = await saved.json()
      assert.equal(address.userId, user.id)
      assert.equal(address.countryIso, 'US')
      assert.equal(
        (await request(`/addresses/${address.id}/default`, 'POST', { kind: 'shipping' })).status,
        204,
      )
      const addresses = await request('/addresses', 'GET')
      assert.equal(addresses.status, 200)
      assert.equal((await addresses.json()).data[0].isDefaultShipping, true)
      assert.equal((await request(`/addresses/${address.id}`, 'DELETE')).status, 204)
    }
    if (options.has('--streak')) {
      phase = 'injected activity streaks'
      const path = `/streaks/${username}`
      assert.equal((await request(path, 'GET', undefined, false)).status, 401)
      const created = await request(path, 'POST', {
        when: '1900-01-01T00:00:00Z',
        freezes_per_period: 99,
      })
      assert.equal(created.status, 200)
      const recorded = await created.json()
      assert.equal(recorded.state.user_id, user.id)
      assert.equal(recorded.state.current_streak, 1)
      assert.ok(Math.abs(Date.now() - Date.parse(recorded.state.last_activity_date)) < 30_000)
      const freeze = await request(`${path}/freeze`, 'POST', { freezes_per_period: 99 })
      assert.equal(freeze.status, 200)
      assert.equal((await freeze.json()).freezeConsumed, false)
      const current = await request(path, 'GET')
      assert.equal(current.status, 200)
      assert.deepEqual(await current.json(), recorded.state)
    }
    if (options.has('--reputation')) {
      phase = 'injected user reputation and badges'
      const score = await request(`/users/${user.id}/reputation`, 'GET', undefined, false)
      assert.equal(score.status, 200)
      assert.deepEqual(await score.json(), {
        userId: user.id,
        score: 0,
        level: 0,
        updatedAt: '1970-01-01T00:00:00.000Z',
      })
      const badges = await request(`/users/${user.id}/badges`, 'GET', undefined, false)
      assert.equal(badges.status, 200)
      assert.deepEqual(await badges.json(), [])
    }
    if (options.has('--readings')) {
      phase = 'injected readings authentication'
      const sensor = { sensor_id: `${username}-sensor`, metric: `${username}-energy`, unit: 'kwh' }
      const first = { ...sensor, value: 1.5, recorded_at: '2026-01-02T00:02:00.000Z' }
      const second = { ...sensor, value: 4.5, recorded_at: '2026-01-02T00:04:59.000Z' }
      const third = { ...sensor, value: 10, recorded_at: '2026-01-02T00:05:00.000Z' }
      const filter = new URLSearchParams({ sensor_id: sensor.sensor_id, metric: sensor.metric })
      assert.equal((await request(`/readings?${filter}`, 'GET', undefined, false)).status, 401)
      assert.equal((await request('/readings', 'POST', first, false)).status, 401)

      phase = 'injected readings ingestion and query'
      const saved = await request('/readings', 'POST', first)
      assert.equal(saved.status, 201)
      const row = await saved.json()
      assert.equal(row.owner_id, user.id)
      assert.equal(row.sensor_id, sensor.sensor_id)
      const batch = await request('/readings/bulk', 'POST', { readings: [third, second] })
      assert.equal(batch.status, 201)
      assert.deepEqual(await batch.json(), { inserted: 2 })
      const raw = await request(`/readings?${filter}`, 'GET')
      assert.equal(raw.status, 200)
      assert.deepEqual(await raw.json(), [first, second, third])

      phase = 'injected readings five-minute aggregation'
      filter.set('granularity', '5min')
      const aggregated = await request(`/readings?${filter}`, 'GET')
      assert.equal(aggregated.status, 200)
      const group = { sensor_id: sensor.sensor_id, metric: sensor.metric }
      assert.deepEqual(await aggregated.json(), [
        {
          ...group,
          bucket_at: '2026-01-02T00:00:00.000Z',
          min: 1.5,
          max: 4.5,
          avg: 3,
          sum: 6,
          count: 2,
        },
        {
          ...group,
          bucket_at: '2026-01-02T00:05:00.000Z',
          min: 10,
          max: 10,
          avg: 10,
          sum: 10,
          count: 1,
        },
      ])
    }
    if (options.has('--event-type')) {
      phase = 'injected event type ownership and CRUD'
      const events = '/event-types'
      const rules = `${events}/availability/rules`
      const slug = `${username}-event`
      const publication = `${events}/by-slug/${slug}`
      const availability = `${publication}/availability?date=2026-05-13`
      const draft = {
        slug,
        name: `${username}-meeting`,
        duration_minutes: 30,
        buffer_before_minutes: 5,
        buffer_after_minutes: 5,
        location_kind: 'video',
        is_active: false,
      }
      assert.equal((await request(events, 'GET', undefined, false)).status, 401)
      assert.equal((await request(events, 'POST', draft, false)).status, 401)
      const created = await request(events, 'POST', draft)
      assert.equal(created.status, 201)
      const event = await created.json()
      assert.equal(event.owner_id, user.id)
      for (const [key, value] of Object.entries(draft)) assert.equal(event[key], value)
      assert.ok(Number.isFinite(Date.parse(event.created_at)))
      const path = `${events}/${event.id}`
      const owned = await request(events, 'GET')
      assert.equal(owned.status, 200)
      assert.deepEqual(await owned.json(), [event])
      assert.equal((await request(path, 'GET', undefined, false)).status, 401)

      for (const [method, payload] of [['GET'], ['PUT', { is_active: true }], ['DELETE']]) {
        const forbidden = await requestAsStranger(path, method, payload)
        assert.equal(forbidden.status, 404)
        assert.deepEqual(await forbidden.json(), { error: 'Event type not found' })
      }

      phase = 'injected event type public availability'
      const weekly = { day_of_week: 3, start_minute: 540, end_minute: 620, timezone: 'UTC' }
      assert.equal((await request(rules, 'PUT', [weekly], false)).status, 401)
      const replaced = await request(rules, 'PUT', [weekly])
      assert.equal(replaced.status, 200)
      const [savedRule] = await replaced.json()
      assert.equal(savedRule.user_id, user.id)
      for (const [key, value] of Object.entries(weekly)) assert.equal(savedRule[key], value)
      const schedule = await request(rules, 'GET')
      assert.equal(schedule.status, 200)
      assert.deepEqual(await schedule.json(), [savedRule])
      for (const url of [publication, availability]) {
        assert.equal((await request(url, 'GET', undefined, false)).status, 404)
      }
      const activated = await request(path, 'PUT', { is_active: true })
      assert.equal(activated.status, 200)
      const active = await activated.json()
      assert.equal(active.is_active, true)
      const bySlug = await request(publication, 'GET', undefined, false)
      assert.equal(bySlug.status, 200)
      assert.deepEqual(await bySlug.json(), { eventType: active })
      const slots = await request(availability, 'GET', undefined, false)
      assert.equal(slots.status, 200)
      assert.deepEqual(await slots.json(), {
        duration_minutes: draft.duration_minutes,
        slots: [
          { start: '2026-05-13T09:00:00.000Z', end: '2026-05-13T09:30:00.000Z', available: true },
          { start: '2026-05-13T09:40:00.000Z', end: '2026-05-13T10:10:00.000Z', available: true },
        ],
      })
      assert.equal((await request(path, 'PUT', { is_active: false })).status, 200)
      for (const url of [publication, availability]) {
        assert.equal((await request(url, 'GET', undefined, false)).status, 404)
      }
      assert.equal((await request(path, 'DELETE')).status, 204)
      assert.equal((await request(path, 'GET')).status, 404)
      const cleared = await request(rules, 'PUT', [])
      assert.equal(cleared.status, 200)
      assert.deepEqual(await cleared.json(), [])
    }
    if (options.has('--meeting')) {
      phase = 'injected meeting ownership and CRUD'
      const meetings = '/meetings'
      const draft = {
        title: `${username}-meeting`,
        scheduled_at: '2026-06-01T09:30:00+02:00',
        attendees: [{ name: `${username}-attendee`, email }],
      }
      assert.equal((await request(meetings, 'GET', undefined, false)).status, 401)
      assert.equal((await request(meetings, 'POST', draft, false)).status, 401)
      const created = await request(meetings, 'POST', draft)
      assert.equal(created.status, 201)
      const meeting = await created.json()
      assert.equal(meeting.owner_id, user.id)
      assert.equal(meeting.title, draft.title)
      assert.deepEqual(meeting.attendees, draft.attendees)
      assert.equal(meeting.status, 'scheduled')
      assert.equal(meeting.scheduled_at, '2026-06-01T07:30:00.000Z')
      assert.equal(meeting.duration_seconds, 0)
      const path = `${meetings}/${meeting.id}`
      const actions = `${path}/action-items`
      const owned = await request(`${meetings}?status=scheduled&page=1&limit=1`, 'GET')
      assert.equal(owned.status, 200)
      assert.deepEqual(await owned.json(), { data: [meeting], total: 1 })
      for (const [method, payload] of [['GET'], ['PUT', { status: 'cancelled' }], ['DELETE']]) {
        const forbidden = await requestAsStranger(path, method, payload)
        assert.equal(forbidden.status, 404)
        assert.deepEqual(await forbidden.json(), { error: 'Meeting not found' })
      }
      const timing = {
        started_at: '2026-06-01T07:30:00.000Z',
        ended_at: '2026-06-01T07:31:30.500Z',
        status: 'completed',
      }
      const updated = await request(path, 'PUT', timing)
      assert.equal(updated.status, 200)
      const completed = await updated.json()
      for (const [key, value] of Object.entries(timing)) assert.equal(completed[key], value)
      assert.equal(completed.duration_seconds, 91)
      const saved = await request(path, 'GET')
      assert.equal(saved.status, 200)
      assert.deepEqual(await saved.json(), completed)

      phase = 'injected meeting action item lifecycle'
      assert.equal((await request(actions, 'GET', undefined, false)).status, 401)
      const actionDraft = {
        description: `${username}-send-recap`,
        assignee: `${username}-attendee`,
        due_date: '2026-06-13',
      }
      const added = await request(actions, 'POST', actionDraft)
      assert.equal(added.status, 201)
      const item = await added.json()
      assert.equal(item.meeting_id, meeting.id)
      assert.equal(item.is_completed, false)
      for (const [key, value] of Object.entries(actionDraft)) assert.equal(item[key], value)
      const actionPath = `${actions}/${item.id}`
      const forbidden = await requestAsStranger(actionPath, 'PUT', { is_completed: true })
      assert.equal(forbidden.status, 404)
      assert.deepEqual(await forbidden.json(), { error: 'Action item not found' })
      const actionPatch = { is_completed: true, assignee: null, due_date: null }
      const changed = await request(actionPath, 'PUT', actionPatch)
      assert.equal(changed.status, 200)
      const finished = await changed.json()
      for (const [key, value] of Object.entries(actionPatch)) assert.equal(finished[key], value)
      const items = await request(actions, 'GET')
      assert.equal(items.status, 200)
      assert.deepEqual(await items.json(), [finished])
      assert.equal((await request(actionPath, 'DELETE')).status, 204)
      const empty = await request(actions, 'GET')
      assert.equal(empty.status, 200)
      assert.deepEqual(await empty.json(), [])
      assert.equal((await request(path, 'DELETE')).status, 204)
      assert.equal((await request(path, 'GET')).status, 404)
    }
    if (options.has('--booking')) {
      phase = 'injected booking ownership and overlap checks'
      const bookings = '/bookings'
      const draft = {
        resourceType: 'rust-room',
        resourceId: `${username}-room`,
        startTime: '2026-06-01T11:00:00+02:00',
        duration: 60,
        notes: `${username}-booking`,
        metadata: { source: `${username}-fixture` },
      }
      assert.equal((await request(bookings, 'GET', undefined, false)).status, 401)
      const guest = await request(bookings, 'POST', draft, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'booking.error.unauthorized')
      const created = await request(bookings, 'POST', draft)
      assert.equal(created.status, 201)
      const booking = await created.json()
      assert.equal(booking.userId, user.id)
      assert.equal(booking.resourceType, draft.resourceType)
      assert.equal(booking.resourceId, draft.resourceId)
      assert.equal(booking.status, 'pending')
      assert.equal(booking.startTime, '2026-06-01T09:00:00.000Z')
      assert.equal(booking.endTime, '2026-06-01T10:00:00.000Z')
      assert.equal(booking.duration, draft.duration)
      assert.equal(booking.notes, draft.notes)
      assert.deepEqual(booking.metadata, draft.metadata)
      assert.ok(Number.isFinite(Date.parse(booking.createdAt)))
      assert.ok(Number.isFinite(Date.parse(booking.updatedAt)))
      const path = `${bookings}/${booking.id}`
      const saved = await request(path, 'GET')
      assert.equal(saved.status, 200)
      assert.deepEqual(await saved.json(), booking)
      const forbidden = await requestAsStranger(path, 'GET')
      assert.equal(forbidden.status, 403)
      assert.equal((await forbidden.json()).errorKey, 'booking.error.forbidden')
      const conflict = await requestAsStranger(bookings, 'POST', {
        ...draft,
        startTime: '2026-06-01T09:30:00.000Z',
        duration: 30,
      })
      assert.equal(conflict.status, 409)
      assert.equal((await conflict.json()).errorKey, 'booking.error.conflict')

      phase = 'injected booking availability and lifecycle'
      const availability = `${bookings}/availability/${draft.resourceType}/${draft.resourceId}?date=2026-06-01&duration=30`
      assert.equal((await request(availability, 'GET', undefined, false)).status, 401)
      const checkSlots = async (expected) => {
        const result = await request(availability, 'GET')
        assert.equal(result.status, 200)
        const slots = await result.json()
        assert.equal(slots.length, 12)
        for (const [hour, available] of expected) {
          const startTime = `2026-06-01T${hour}:00:00.000Z`
          assert.deepEqual(
            slots.find((slot) => slot.startTime === startTime),
            { startTime, endTime: `2026-06-01T${hour}:30:00.000Z`, available },
          )
        }
      }
      await checkSlots([
        ['09', false],
        ['11', true],
      ])
      const premature = await request(`${path}/complete`, 'POST')
      assert.equal(premature.status, 409)
      assert.equal((await premature.json()).errorKey, 'booking.error.cannotComplete')
      const confirmed = await request(`${path}/confirm`, 'POST')
      assert.equal(confirmed.status, 200)
      assert.equal((await confirmed.json()).status, 'confirmed')
      const newStart = '2026-06-01T11:00:00.000Z'
      const moved = await request(`${path}/reschedule`, 'PUT', {
        startTime: newStart,
        duration: 45,
      })
      assert.equal(moved.status, 200)
      const rescheduled = await moved.json()
      assert.equal(rescheduled.status, 'confirmed')
      assert.equal(rescheduled.startTime, newStart)
      assert.equal(rescheduled.endTime, '2026-06-01T11:45:00.000Z')
      assert.equal(rescheduled.duration, 45)
      await checkSlots([
        ['09', true],
        ['11', false],
      ])
      const reason = `${username}-cancelled`
      const canceled = await request(`${path}/cancel`, 'POST', { reason })
      assert.equal(canceled.status, 200)
      const canceledBooking = await canceled.json()
      assert.equal(canceledBooking.status, 'cancelled')
      assert.deepEqual(canceledBooking.metadata, { ...draft.metadata, cancellationReason: reason })
      await checkSlots([['11', true]])
      const history = await request(`${bookings}?status=cancelled&page=1&limit=1`, 'GET')
      assert.equal(history.status, 200)
      assert.deepEqual(await history.json(), {
        data: [canceledBooking],
        total: 1,
        page: 1,
        limit: 1,
      })
    }
    if (options.has('--journal')) {
      phase = 'injected journal ownership and entry CRUD'
      const entries = '/journal/entries'
      assert.equal((await request(entries, 'GET', undefined, false)).status, 401)
      const draft = {
        title: `${username}-journal`,
        body: `${username}-draft`,
        mood: 'good',
        tags: [`${username}-journal-tag`],
      }
      const created = await request(entries, 'POST', draft)
      assert.equal(created.status, 201)
      const entry = await created.json()
      assert.equal(typeof entry.id, 'string')
      const { id } = entry
      assert.equal(entry.title, draft.title)
      assert.equal(entry.body, draft.body)
      assert.equal(entry.mood, draft.mood)
      assert.deepEqual(entry.tags, draft.tags)
      const listing = await request(entries, 'GET')
      assert.equal(listing.status, 200)
      assert.deepEqual(
        (await listing.json()).map(({ id: entryId }) => entryId),
        [id],
      )
      const path = `${entries}/${id}`
      assert.equal((await request(path, 'GET', undefined, false)).status, 401)
      const updated = {
        title: `${username}-journal-edited`,
        body: `${username}-edited, "quoted"\n${username}-second-line`,
        mood: 'neutral',
      }
      assert.equal((await request(path, 'PUT', updated)).status, 200)
      const saved = await request(path, 'GET')
      assert.equal(saved.status, 200)
      const { title, body, mood, tags } = await saved.json()
      assert.deepEqual({ title, body, mood, tags }, { ...updated, tags: draft.tags })

      phase = 'injected journal streak and export formats'
      const streak = await request('/journal/streak', 'GET')
      assert.equal(streak.status, 200)
      assert.deepEqual(await streak.json(), { streak: 1 })
      assert.equal((await request('/journal/export/json', 'GET', undefined, false)).status, 401)
      const exportJournal = async (format, contentType) => {
        const exported = await request(`/journal/export/${format}`, 'GET')
        assert.equal(exported.status, 200)
        assert.equal(exported.headers.get('content-type'), `${contentType}; charset=utf-8`)
        assert.match(
          exported.headers.get('content-disposition') ?? '',
          new RegExp(`^attachment; filename="journal-\\d{4}-\\d{2}-\\d{2}\\.${format}"$`),
        )
        return exported
      }
      const json = await exportJournal('json', 'application/json')
      const { records } = await json.json()
      assert.equal(records.length, 1)
      assert.equal(records[0].id, id)
      assert.equal(records[0].body, body)
      const csv = await exportJournal('csv', 'text/csv')
      assert.ok((await csv.text()).includes(`"${body.replaceAll('"', '""')}"`))
      const text = await exportJournal('txt', 'text/plain')
      const contents = await text.text()
      assert.ok(contents.includes(`## ${title}`))
      assert.ok(contents.includes(`Tags: ${tags[0]}`))

      phase = 'injected journal entry removal'
      assert.equal((await request(path, 'DELETE')).status, 204)
      assert.equal((await request(path, 'GET')).status, 404)
      const remaining = await request(entries, 'GET')
      assert.equal(remaining.status, 200)
      assert.deepEqual(await remaining.json(), [])
    }
    if (options.has('--medication')) {
      phase = 'injected medication schedule CRUD'
      assert.equal((await request('/medications', 'GET', undefined, false)).status, 401)
      const schedule = {
        name: `${username}-medication`,
        dosage: 'rust-synthetic-dose',
        frequency: 'twice_daily',
        times_of_day: ['07:00', '18:00'],
        start_date: '2026-01-04',
      }
      const created = await request('/medications', 'POST', schedule)
      assert.equal(created.status, 201)
      const medication = await created.json()
      assert.equal(medication.owner_id, user.id)
      assert.equal(medication.frequency, schedule.frequency)
      assert.deepEqual(medication.times_of_day, schedule.times_of_day)
      const listing = await request('/medications', 'GET')
      assert.equal(listing.status, 200)
      assert.deepEqual(
        (await listing.json()).map(({ id }) => id),
        [medication.id],
      )
      const path = `/medications/${medication.id}`
      const notes = `${username}-schedule-updated`
      assert.equal((await request(path, 'PUT', { notes })).status, 200)
      const saved = await request(path, 'GET')
      assert.equal(saved.status, 200)
      assert.equal((await saved.json()).notes, notes)

      phase = 'injected medication dose logs and adherence'
      const logs = `${path}/logs`
      for (const [status, time] of [
        ['taken', '2026-01-05T07:00:00Z'],
        ['missed', '2026-01-05T18:00:00Z'],
      ]) {
        const logged = await request(logs, 'POST', { status, taken_at: time })
        assert.equal(logged.status, 201)
        const dose = await logged.json()
        assert.equal(dose.medication_id, medication.id)
        assert.equal(dose.status, status)
      }
      const history = await request(logs, 'GET')
      assert.equal(history.status, 200)
      assert.deepEqual(
        (await history.json()).map(({ status }) => status),
        ['missed', 'taken'],
      )
      const adherence = '/medications/adherence?from=2026-01-04&to=2026-01-06'
      const measured = await request(adherence, 'GET')
      assert.equal(measured.status, 200)
      assert.deepEqual(await measured.json(), { taken: 1, total: 2, rate: 0.5 })
      assert.equal((await request(path, 'DELETE')).status, 204)
      assert.equal((await request(path, 'GET')).status, 404)
      const cleared = await request(adherence, 'GET')
      assert.equal(cleared.status, 200)
      assert.deepEqual(await cleared.json(), { taken: 0, total: 0, rate: 0 })
    }
    if (options.has('--task')) {
      phase = 'injected task CRUD and completion'
      assert.equal((await request('/tasks', 'GET', undefined, false)).status, 401)
      const createTask = async (label, position) => {
        const title = `${username}-${label}`
        const created = await request('/tasks', 'POST', { title, position })
        assert.equal(created.status, 201)
        const task = await created.json()
        assert.equal(task.title, title)
        assert.equal(task.completed, false)
        return task.id
      }
      const first = await createTask('first-task', 1)
      const second = await createTask('second-task', 2)
      const listTasks = async (query = '') => {
        const listing = await request(`/tasks${query}`, 'GET')
        assert.equal(listing.status, 200)
        return (await listing.json()).map(({ id }) => id)
      }
      assert.deepEqual(await listTasks(), [first, second])
      const completion = await request(`/tasks/${first}`, 'PUT', { is_completed: true })
      assert.equal(completion.status, 200)
      const completed = await completion.json()
      assert.equal(completed.completed, true)
      assert.ok(Number.isFinite(Date.parse(completed.completed_at)))
      assert.deepEqual(await listTasks('?completed=true'), [first])

      phase = 'injected task reordering and removal'
      const reordered = await request('/tasks/reorder', 'POST', {
        tasks: [
          { id: first, position: 4 },
          { id: second, position: 3 },
        ],
      })
      assert.equal(reordered.status, 200)
      assert.deepEqual(await reordered.json(), { updated: 2 })
      assert.deepEqual(await listTasks(), [second, first])
      assert.equal((await request(`/tasks/${first}`, 'DELETE')).status, 204)
      assert.equal((await request(`/tasks/${first}`, 'GET')).status, 404)
      assert.equal((await request(`/tasks/${second}`, 'DELETE')).status, 204)
      assert.deepEqual(await listTasks(), [])
    }
    if (options.has('--status-page')) {
      phase = 'injected status page rejects unprivileged writes'
      const name = `${username}-status-service`
      const title = `${username}-status-incident`
      const id = randomUUID()
      const attempts = [
        [
          'POST',
          '/status/services',
          { name, url: 'http://127.0.0.1:1/rust-health', groupName: 'rust-scaffold' },
        ],
        ['PATCH', `/status/services/${id}`, { name }],
        ['DELETE', `/status/services/${id}`],
        [
          'POST',
          '/status/incidents',
          {
            serviceId: id,
            title,
            severity: 'minor',
            status: 'investigating',
            startedAt: '2026-12-07T18:00:00Z',
          },
        ],
        ['PATCH', `/status/incidents/${id}`, { status: 'identified' }],
      ]
      for (const [method, path, body] of attempts) {
        assert.equal((await request(path, method, body, false)).status, 401)
        const denied = await request(path, method, body)
        assert.equal(denied.status, 403)
        assert.equal((await denied.json()).errorKey, 'status.error.forbidden')
      }

      phase = 'injected status page permits public reads'
      const readStatus = async (path) => {
        const published = await request(path, 'GET', undefined, false)
        assert.equal(published.status, 200)
        return published.json()
      }
      const summary = await readStatus('/status')
      assert.ok(['operational', 'degraded', 'down'].includes(summary.status))
      assert.ok(Number.isFinite(Date.parse(summary.checkedAt)))
      const services = await readStatus('/status/services')
      const incidents = await readStatus('/status/incidents')
      const uptime = await readStatus('/status/uptime')
      assert.ok(Array.isArray(summary.services))
      assert.ok(Array.isArray(services))
      assert.ok(Array.isArray(incidents))
      assert.ok(Array.isArray(uptime))
      assert.ok(!summary.services.some((service) => service.name === name))
      assert.ok(!services.some((service) => service.name === name))
      assert.ok(!incidents.some((incident) => incident.title === title))
    }
    if (options.has('--audio-render')) {
      phase = 'injected audio render queue with shared job routes'
      const render = {
        session: {
          duration: 1,
          channels: [
            {
              id: 'rust-audio-channel',
              clips: [
                { id: 'rust-audio-clip', audioUrl: 'rust-fixture.wav', startTime: 0, duration: 1 },
              ],
            },
          ],
        },
        options: { format: 'wav' },
      }
      assert.equal((await request('/render/audio', 'POST', render, false)).status, 401)
      const created = await request('/render/audio', 'POST', render)
      assert.equal(created.status, 202)
      const job = await created.json()
      assert.equal(job.status, 'queued')
      assert.equal(job.queueName, 'audio-render')
      assert.equal(job.session, undefined)
      const jobPath = `/render/jobs/${job.id}`
      for (const method of ['GET', 'DELETE']) {
        assert.equal((await request(jobPath, method, undefined, false)).status, 401)
        const denied = await requestAsStranger(jobPath, method)
        assert.equal(denied.status, 404)
        assert.deepEqual(await denied.json(), { status: 'failed', error: 'Unknown jobId' })
      }
      let status
      for (let attempt = 0; attempt < 100; attempt++) {
        const response = await request(jobPath, 'GET')
        assert.equal(response.status, 200)
        status = await response.json()
        assert.equal(status.id, job.id)
        if (!['queued', 'processing'].includes(status.status)) break
        await delay(50)
      }
      if (process.env.MOLECULE_RUST_TEST_FFMPEG_AVAILABLE === '1') {
        assert.equal(status.status, 'completed')
        assert.equal(status.format, 'wav')
        const bytes = await readFile(status.outputPath)
        assert.equal(bytes.subarray(0, 4).toString(), 'RIFF')
        assert.equal(bytes.subarray(8, 12).toString(), 'WAVE')
        const denied = await requestAsStranger(jobPath, 'GET')
        assert.equal(denied.status, 404)
        const finished = await request(jobPath, 'DELETE')
        assert.equal(finished.status, 409)
        assert.deepEqual(await finished.json(), { error: 'Job already completed' })
      } else {
        assert.equal(status.status, 'failed')
        assert.equal(status.error, 'FFmpeg executable is unavailable')
      }
    }
    if (options.has('--video-render')) {
      phase = 'injected video render queue'
      const render = {
        timeline: {
          duration: 1,
          resolution: { width: 64, height: 48 },
          fps: 15,
          tracks: [
            {
              id: 'rust-video-track',
              kind: 'video',
              clips: [{ id: 'rust-video-clip', source: 'rust-fixture.mp4', start: 0, duration: 1 }],
            },
          ],
        },
      }
      assert.equal((await request('/render/video', 'POST', render, false)).status, 401)
      const created = await request('/render/video', 'POST', render)
      assert.equal(created.status, 202)
      const job = await created.json()
      assert.equal(job.status, 'queued')
      assert.equal(job.queueName, 'video-render')
      const jobPath = `/render/jobs/${job.jobId}`
      for (const method of ['GET', 'DELETE']) {
        const denied = await requestAsStranger(jobPath, method)
        assert.equal(denied.status, 404)
        assert.deepEqual(await denied.json(), { status: 'failed', error: 'Unknown jobId' })
      }
      let status
      for (let attempt = 0; attempt < 100; attempt++) {
        const response = await request(jobPath, 'GET')
        assert.equal(response.status, 200)
        status = await response.json()
        if (!['queued', 'rendering'].includes(status.status)) break
        await delay(50)
      }
      if (process.env.MOLECULE_RUST_TEST_FFMPEG_AVAILABLE === '1') {
        assert.equal(status.status, 'completed')
        assert.equal(status.progress, 1)
        const bytes = await readFile(status.outputUrl)
        assert.equal(bytes.subarray(4, 8).toString(), 'ftyp')
        const denied = await requestAsStranger(jobPath, 'GET')
        assert.equal(denied.status, 404)
        assert.deepEqual(await denied.json(), { status: 'failed', error: 'Unknown jobId' })
      } else {
        assert.equal(status.status, 'failed')
        assert.equal(status.error, 'FFmpeg executable is unavailable')
      }
    }
    if (options.has('--qr-code')) {
      phase = 'injected QR code route'
      const code = `/qr/${encodeURIComponent('rust-café/fixture')}`
      const svg = await request(`${code}?format=svg&format=png&size=72.5`, 'GET', undefined, false)
      assert.equal(svg.status, 200)
      assert.equal(svg.headers.get('content-type'), 'image/svg+xml')
      assert.match(await svg.text(), /^<svg .*width="72\.5".*shape-rendering="crispEdges">/)
      const png = await request(code, 'GET', undefined, false)
      assert.equal(png.status, 200)
      assert.equal(png.headers.get('content-type'), 'image/png')
      const bytes = Buffer.from(await png.arrayBuffer())
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(Number(png.headers.get('content-length')), bytes.length)
      const dataUrl = await request(`${code}?format=dataUrl`, 'GET', undefined, false)
      assert.equal(dataUrl.status, 200)
      assert.match(await dataUrl.text(), /^data:image\/svg\+xml;base64,/)
      const invalid = await request(`${code}?size=4097`, 'GET', undefined, false)
      assert.equal(invalid.status, 400)
      assert.deepEqual(await invalid.json(), { error: 'size must be ≤ 1024' })
    }
    if (options.has('--tag')) {
      phase = 'injected tag taxonomy permits public reads'
      for (const path of ['/tags', '/tags/popular']) {
        const published = await request(path, 'GET', undefined, false)
        assert.equal(published.status, 200)
        assert.ok(Array.isArray(await published.json()))
      }

      phase = 'injected tag taxonomy rejects unprivileged writes'
      const tag = { name: `${username}-tag` }
      const tagPath = `/tags/${randomUUID()}`
      assert.equal((await request('/tags', 'POST', tag, false)).status, 401)
      for (const [method, path, body] of [
        ['POST', '/tags', tag],
        ['PATCH', tagPath, tag],
        ['DELETE', tagPath],
      ]) {
        const denied = await request(path, method, body)
        assert.equal(denied.status, 403)
        assert.ok((await denied.json()).errorKey === 'tag.error.forbidden')
      }

      phase = 'injected tag association requires a registered owner resolver'
      const ownerType = `${username}-owner`
      // Ownership must be checked before validating the tag ID.
      const association = await request(`/${ownerType}/${user.id}/tags`, 'POST', {})
      assert.equal(association.status, 404)
      assert.ok((await association.json()).errorKey === 'tag.error.notFound')
    }
    if (options.has('--property')) {
      phase = 'injected property ownership and draft visibility'
      const properties = '/properties'
      const draft = {
        name: `${username}-property`,
        city: `${username}-city`,
        addressLine1: ' 42 Rust Lane ',
        countryCode: ' ee ',
        ownerId: randomUUID(),
      }
      const guest = await request(properties, 'POST', draft, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'property.error.unauthorized')
      const created = await request(properties, 'POST', draft)
      assert.equal(created.status, 201)
      const property = await created.json()
      assert.equal(property.ownerId, user.id)
      assert.equal(property.slug, draft.name)
      assert.equal(property.status, 'draft')
      assert.equal(property.type, 'apartment')
      assert.equal(property.countryCode, 'EE')
      assert.equal(property.addressLine1, '42 Rust Lane')
      assert.equal(property.unitCount, 0)
      assert.equal(property.deletedAt, null)
      const path = `${properties}/${property.id}`
      const units = `${path}/units`
      const listing = `${properties}?city=${encodeURIComponent(draft.city)}&page=1&perPage=5`
      for (const target of [path, units]) {
        for (const hidden of [
          await request(target, 'GET', undefined, false),
          await requestAsStranger(target, 'GET'),
        ]) {
          assert.equal(hidden.status, 404)
          assert.equal((await hidden.json()).errorKey, 'property.error.notFound')
        }
      }
      const guestList = await request(`${listing}&status=draft`, 'GET', undefined, false)
      assert.equal(guestList.status, 200)
      assert.deepEqual(await guestList.json(), { data: [], page: 1, perPage: 5 })
      const drafts = await request(`${listing}&status=draft`, 'GET')
      assert.equal(drafts.status, 200)
      assert.deepEqual(await drafts.json(), { data: [property], page: 1, perPage: 5 })
      const forbidden = await requestAsStranger(path, 'PATCH', { status: 'active' })
      assert.equal(forbidden.status, 403)
      assert.equal((await forbidden.json()).errorKey, 'property.error.forbidden')

      phase = 'injected property unit and public publication'
      const unitDraft = { name: `${username}-unit`, bedrooms: 1, isAvailable: false }
      const forbiddenUnit = await requestAsStranger(units, 'POST', unitDraft)
      assert.equal(forbiddenUnit.status, 403)
      assert.equal((await forbiddenUnit.json()).errorKey, 'property.error.forbidden')
      const unitResponse = await request(units, 'POST', unitDraft)
      assert.equal(unitResponse.status, 201)
      const unit = await unitResponse.json()
      assert.equal(unit.propertyId, property.id)
      assert.equal(unit.name, unitDraft.name)
      assert.equal(unit.bedrooms, 1)
      assert.equal(unit.isAvailable, false)
      const publish = await request(path, 'PATCH', {
        status: 'active',
        type: 'hotel',
        ownerId: draft.ownerId,
        unitCount: 99,
      })
      assert.equal(publish.status, 200)
      const published = await publish.json()
      assert.equal(published.status, 'active')
      assert.equal(published.type, 'hotel')
      assert.equal(published.ownerId, user.id)
      assert.equal(published.unitCount, 1)
      const publicListing = await request(`${listing}&type=hotel`, 'GET', undefined, false)
      assert.equal(publicListing.status, 200)
      assert.deepEqual(await publicListing.json(), { data: [published], page: 1, perPage: 5 })
      const publicProperty = await request(path, 'GET', undefined, false)
      assert.equal(publicProperty.status, 200)
      assert.deepEqual(await publicProperty.json(), published)
      const publicUnits = await request(units, 'GET', undefined, false)
      assert.equal(publicUnits.status, 200)
      assert.deepEqual(await publicUnits.json(), [unit])

      phase = 'injected property owner deletion'
      const deniedDelete = await requestAsStranger(path, 'DELETE')
      assert.equal(deniedDelete.status, 403)
      assert.equal((await deniedDelete.json()).errorKey, 'property.error.forbidden')
      assert.equal((await request(path, 'DELETE')).status, 204)
      for (const target of [path, units]) {
        const missing = await request(target, 'GET')
        assert.equal(missing.status, 404)
        assert.equal((await missing.json()).errorKey, 'property.error.notFound')
      }
    }
    if (options.has('--article')) {
      phase = 'injected article author draft and publication'
      const articles = '/articles'
      const title = `${username}-article`
      const tag = `${username}-topic`
      const guest = await request(articles, 'POST', { title }, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const created = await request(articles, 'POST', {
        title: ` ${title} `,
        body: ` ${title} body `,
        status: 'draft',
        tagList: [tag, ` ${tag} `],
        metadata: { fixture: username },
      })
      assert.equal(created.status, 201)
      const draft = await created.json()
      assert.equal(draft.title, title)
      assert.equal(draft.body, `${title} body`)
      assert.equal(draft.authorId, user.id)
      assert.deepEqual(draft.author, {
        id: user.id,
        username,
        name: username,
        bio: null,
        avatar: null,
      })
      assert.equal(draft.status, 'draft')
      assert.equal(draft.publishedAt, null)
      assert.deepEqual(draft.tagList, [tag])
      assert.equal('metadata' in draft, false)
      assert.equal(draft.slug, title)
      const path = `${articles}/${draft.slug}`
      const hidden = await request(path, 'GET', undefined, false)
      assert.equal(hidden.status, 404)
      assert.equal((await hidden.json()).errorKey, 'article.error.notFound')
      const deniedDraft = await requestAsStranger(path, 'PUT', { title: `${title}-other` })
      assert.equal(deniedDraft.status, 404)
      assert.equal((await deniedDraft.json()).errorKey, 'article.error.notFound')
      const query = `${articles}?status=draft&authorId=${user.id}&limit=1`
      const ownerList = await request(query, 'GET')
      assert.equal(ownerList.status, 200)
      assert.deepEqual(await ownerList.json(), { data: [draft], limit: 1, offset: 0, total: 1 })
      const strangerList = await requestAsStranger(query, 'GET')
      assert.equal(strangerList.status, 403)
      assert.equal((await strangerList.json()).errorKey, 'article.error.notAuthor')
      const guestList = await request(query, 'GET', undefined, false)
      assert.equal(guestList.status, 401)
      assert.equal((await guestList.json()).errorKey, 'resource.error.unauthorized')

      const updated = await request(path, 'PUT', { status: 'published' })
      assert.equal(updated.status, 200)
      const published = await updated.json()
      assert.equal(published.id, draft.id)
      assert.equal(published.status, 'published')
      assert.ok(Number.isFinite(Date.parse(published.publishedAt)))
      const publishedPath = `${articles}/${published.slug}`
      const retitled = await request(publishedPath, 'PUT', { title: `${title}-edited` })
      assert.equal(retitled.status, 200)
      const edited = await retitled.json()
      assert.equal(edited.slug, published.slug)
      assert.equal(edited.title, `${title}-edited`)
      const publicArticle = await request(publishedPath, 'GET', undefined, false)
      assert.equal(publicArticle.status, 200)
      assert.deepEqual(await publicArticle.json(), edited)
      const deniedPublished = await requestAsStranger(publishedPath, 'DELETE')
      assert.equal(deniedPublished.status, 403)
      assert.equal((await deniedPublished.json()).errorKey, 'article.error.notAuthor')
      assert.equal((await request(publishedPath, 'DELETE')).status, 204)
      assert.equal((await request(publishedPath, 'GET', undefined, false)).status, 404)
    }
    if (options.has('--thread')) {
      phase = 'injected creator thread messages and read cursor'
      const threads = '/threads'
      const guest = await request(threads, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const draft = {
        title: `${username}-thread`,
        resourceType: 'rust-test-order',
        resourceId: `${username}-order`,
      }
      const created = await request(threads, 'POST', draft)
      assert.equal(created.status, 201)
      const thread = await created.json()
      assert.deepEqual(thread, {
        ...draft,
        id: thread.id,
        creatorId: user.id,
        closed: false,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
      })
      assert.ok(Number.isFinite(Date.parse(thread.createdAt)))
      const path = `${threads}/${thread.id}`
      const messages = `${path}/messages`
      for (const deniedPath of [path, messages]) {
        const denied = await requestAsStranger(deniedPath, 'GET')
        assert.equal(denied.status, 404)
        assert.equal((await denied.json()).errorKey, 'resource.error.notFound')
      }
      const query = `${threads}?${new URLSearchParams({
        resourceType: draft.resourceType,
        resourceId: draft.resourceId,
        closed: 'false',
        limit: '1',
      })}`
      const ownerList = await request(query, 'GET')
      assert.equal(ownerList.status, 200)
      assert.deepEqual(await ownerList.json(), { data: [thread], limit: 1, offset: 0, total: 1 })

      const unread = async (count, fetchResource = request) => {
        const response = await fetchResource('/threads/unread', 'GET')
        assert.equal(response.status, 200)
        assert.deepEqual(await response.json(), { count })
      }
      await unread(0)
      const sent = []
      for (const label of ['first', 'second']) {
        const body = `${username}-${label}`
        const response = await request(messages, 'POST', { body })
        assert.equal(response.status, 201)
        const message = await response.json()
        assert.equal(message.threadId, thread.id)
        assert.equal(message.userId, user.id)
        assert.equal(message.body, body)
        assert.equal(message.editedAt, null)
        sent.push(message)
      }
      const [first, second] = sent
      assert.notEqual(first.id, second.id)
      const page = await request(`${messages}?limit=1&offset=1`, 'GET')
      assert.equal(page.status, 200)
      assert.deepEqual(await page.json(), { data: [second], limit: 1, offset: 1, total: 2 })
      await unread(1)
      await unread(0, requestAsStranger)
      for (const [message, remaining] of [
        [first, 1],
        [second, 0],
      ]) {
        const marked = await request(`${path}/read`, 'POST', { lastReadMessageId: message.id })
        assert.equal(marked.status, 204)
        await unread(remaining)
      }
      const closed = await request(path, 'PATCH', { closed: true })
      assert.equal(closed.status, 200)
      assert.equal((await closed.json()).closed, true)
      const blocked = await request(messages, 'POST', { body: username })
      assert.equal(blocked.status, 404)
      assert.equal((await blocked.json()).errorKey, 'thread.error.closedOrNotFound')
      assert.equal((await request(path, 'DELETE')).status, 204)
    }
    if (options.has('--cart')) {
      phase = 'injected cart pricing and account isolation'
      const guest = await request('/cart', 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'cart.error.unauthorized')
      const empty = { itemCount: 0, uniqueItems: 0, subtotal: 0, total: 0 }
      const summary = async (expected, fetchResource = request) => {
        const response = await fetchResource('/cart/summary', 'GET')
        assert.equal(response.status, 200)
        assert.deepEqual(await response.json(), expected)
      }
      await summary(empty)
      const items = '/cart/items'
      const item = {
        productId: `${username}-product`,
        name: `${username}-cart-product`,
        price: 19.95,
        quantity: 2,
        metadata: { fixture: username },
      }
      const invalidPrice = await request(items, 'POST', { ...item, price: -1 })
      assert.equal(invalidPrice.status, 400)
      assert.equal((await invalidPrice.json()).errorKey, 'cart.error.invalidPrice')
      await summary(empty)
      const created = await request(items, 'POST', item)
      assert.equal(created.status, 201)
      const initial = await created.json()
      assert.equal(initial.userId, user.id)
      assert.equal(initial.items.length, 1)
      assert.equal(initial.items[0].productId, item.productId)
      assert.equal(initial.items[0].price, item.price)
      assert.deepEqual(initial.items[0].metadata, item.metadata)
      assert.equal(initial.subtotal, 39.9)
      assert.equal(initial.total, 39.9)
      const added = await request(items, 'POST', item)
      assert.equal(added.status, 201)
      const combined = await added.json()
      assert.equal(combined.id, initial.id)
      assert.equal(combined.items.length, 1)
      assert.equal(combined.items[0].id, initial.items[0].id)
      assert.equal(combined.items[0].quantity, 4)
      await summary({ itemCount: 4, uniqueItems: 1, subtotal: 79.8, total: 79.8 })

      const path = `${items}/${combined.items[0].id}`
      const denied = await requestAsStranger(path, 'PUT', { quantity: 1 })
      assert.equal(denied.status, 404)
      assert.equal((await denied.json()).errorKey, 'cart.error.notFound')
      await summary(empty, requestAsStranger)
      const changed = await request(path, 'PUT', { quantity: 5 })
      assert.equal(changed.status, 200)
      const updated = await changed.json()
      assert.equal(updated.items[0].quantity, 5)
      assert.equal(updated.total, 99.75)
      const current = await request('/cart', 'GET')
      assert.equal(current.status, 200)
      assert.deepEqual(await current.json(), updated)
      await summary({ itemCount: 5, uniqueItems: 1, subtotal: 99.75, total: 99.75 })
      assert.equal((await request('/cart', 'DELETE')).status, 204)
      await summary(empty)
    }
    if (options.has('--workspace')) {
      phase = 'injected workspace ownership and membership'
      const workspaces = '/workspaces'
      const guest = await request(workspaces, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const name = `${username}-workspace`
      const created = await request(workspaces, 'POST', { name })
      assert.equal(created.status, 201)
      const workspace = await created.json()
      assert.equal(workspace.ownerId, user.id)
      assert.equal(workspace.slug, name)
      assert.equal(workspace.deletedAt, null)
      const path = `${workspaces}/${workspace.id}`
      const outsider = await requestAsStranger(path, 'GET')
      assert.equal(outsider.status, 403)
      assert.equal((await outsider.json()).errorKey, 'workspace.error.notAMember')
      const outsiderList = await requestAsStranger(workspaces, 'GET')
      assert.equal(outsiderList.status, 200)
      assert.deepEqual(await outsiderList.json(), { data: [], limit: 20, offset: 0, total: 0 })

      phase = 'injected workspace invite and role checks'
      const member = stranger?.getUser()
      assert.ok(member?.email && member.id)
      const invite = await request(`${path}/invites`, 'POST', {
        email: member.email.toUpperCase(),
        role: 'member',
      })
      assert.equal(invite.status, 201)
      assert.equal(invite.headers.get('cache-control'), 'no-store')
      const { token } = await invite.json()
      assert.ok(typeof token === 'string' && /^[\da-f]{64}$/i.test(token))
      const acceptPath = `${workspaces}/invites/accept`
      const accepted = await requestAsStranger(acceptPath, 'POST', { token })
      assert.equal(accepted.status, 200)
      assert.equal(accepted.headers.get('cache-control'), 'no-store')
      const membership = await accepted.json()
      assert.equal(membership.workspaceId, workspace.id)
      assert.equal(membership.userId, member.id)
      assert.equal(membership.role, 'member')
      const replay = await requestAsStranger(acceptPath, 'POST', { token })
      assert.equal(replay.status, 400)
      assert.equal((await replay.json()).errorKey, 'workspace.error.invalidInvite')
      const visible = await requestAsStranger(path, 'GET')
      assert.equal(visible.status, 200)
      assert.equal((await visible.json()).id, workspace.id)
      const forbidden = await requestAsStranger(path, 'PATCH', { name: `${name}-denied` })
      assert.equal(forbidden.status, 403)
      assert.equal((await forbidden.json()).errorKey, 'workspace.error.insufficientRole')
      assert.equal((await request(path, 'DELETE')).status, 204)
      const removed = await request(path, 'GET')
      assert.equal(removed.status, 403)
      assert.equal((await removed.json()).errorKey, 'workspace.error.notAMember')
      const removedMember = await requestAsStranger(path, 'GET')
      assert.equal(removedMember.status, 403)
      assert.equal((await removedMember.json()).errorKey, 'workspace.error.notAMember')
    }
    if (options.has('--invoice') || options.has('--invoices')) {
      phase = 'injected invoice totals and owner isolation'
      const invoices = '/invoices'
      const guest = await request(invoices, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.deepEqual(await guest.json(), { error: 'Unauthorized.' })
      const clientId = `${username}-invoice-client`
      const created = await request(invoices, 'POST', {
        client_id: clientId,
        user_id: randomUUID(),
        items: [{ description: `${username}-invoice-line`, quantity: 2.5, unit_price: 24 }],
        tax_rate: 7.25,
        due_date: '2030-01-02',
      })
      assert.equal(created.status, 201)
      const invoice = await created.json()
      assert.equal(invoice.user_id, user.id)
      assert.equal(invoice.client_id, clientId)
      assert.equal(invoice.status, 'draft')
      assert.equal(invoice.currency, 'USD')
      assert.equal(invoice.due_date, '2030-01-02')
      assert.equal(invoice.tax_amount, 4.35)
      assert.equal(invoice.total, 64.35)
      const path = `${invoices}/${invoice.id}`
      const payment = `${path}/payment`
      const listing = `${invoices}?client_id=${encodeURIComponent(clientId)}`
      for (const query of [listing, `${listing}&status=draft&limit=1`]) {
        const owned = await request(query, 'GET')
        assert.equal(owned.status, 200)
        assert.deepEqual((await owned.json()).data, [invoice])
        const foreignList = await requestAsStranger(query, 'GET')
        assert.equal(foreignList.status, 200)
        assert.deepEqual((await foreignList.json()).data, [])
      }
      for (const denied of [
        await requestAsStranger(path, 'GET'),
        await requestAsStranger(payment, 'POST', { amount: 1 }),
      ]) {
        assert.equal(denied.status, 404)
        assert.deepEqual(await denied.json(), { error: 'Invoice not found' })
      }

      phase = 'injected invoice partial and full payment records'
      const sent = await request(path, 'PUT', { status: 'sent', notes: `${username}-invoice-sent` })
      assert.equal(sent.status, 200)
      assert.equal((await sent.json()).status, 'sent')
      const partial = await request(payment, 'POST', { amount: 20 })
      assert.equal(partial.status, 200)
      const balance = await partial.json()
      assert.equal(balance.status, 'partial')
      assert.equal(balance.amount_paid, 20)
      assert.equal(balance.paid_at, null)
      const paid = await request(payment, 'POST', { amount: 44.35 })
      assert.equal(paid.status, 200)
      const settled = await paid.json()
      assert.equal(settled.status, 'paid')
      assert.equal(settled.amount_paid, 64.35)
      assert.ok(Number.isFinite(Date.parse(settled.paid_at)))
      assert.equal((await request(path, 'DELETE')).status, 204)
      assert.equal((await request(path, 'GET')).status, 404)
    }
    if (options.has('--activity-feed')) {
      phase = 'injected activity feed actor binding and filtering'
      const activities = '/activities'
      const feed = `${activities}/feed`
      const guest = await request(feed, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const resourceType = `${username}-activity`
      const resourceId = `${username}-activity-record`
      const metadata = { tag: `${username}-activity-fixture` }
      const logged = await request(activities, 'POST', {
        actorId: randomUUID(),
        action: 'created',
        resourceType,
        resourceId,
        metadata,
      })
      assert.equal(logged.status, 201)
      const activity = await logged.json()
      assert.equal(activity.actorId, user.id)
      assert.equal(activity.resourceId, resourceId)
      assert.deepEqual(activity.metadata, metadata)
      assert.ok(Number.isFinite(Date.parse(activity.createdAt)))
      const filtered = await request(`${feed}?resourceType=${resourceType}&action=created`, 'GET')
      assert.equal(filtered.status, 200)
      assert.deepEqual(await filtered.json(), { data: [activity], total: 1, limit: 20, offset: 0 })
      const timeline = await requestAsStranger(`${activities}/${resourceType}/${resourceId}`, 'GET')
      assert.equal(timeline.status, 200)
      assert.deepEqual((await timeline.json()).data, [activity])

      phase = 'injected activity feed per-account seen cursor'
      const unseen = `${activities}/unseen`
      const before = await request(unseen, 'GET')
      const otherBefore = await requestAsStranger(unseen, 'GET')
      assert.equal(before.status, 200)
      assert.equal(otherBefore.status, 200)
      const { count } = await before.json()
      const { count: otherCount } = await otherBefore.json()
      assert.ok(count >= 1 && otherCount >= 1)
      assert.equal(
        (await request(`${activities}/seen`, 'POST', { upToId: activity.id })).status,
        204,
      )
      const after = await request(unseen, 'GET')
      const otherAfter = await requestAsStranger(unseen, 'GET')
      assert.equal(after.status, 200)
      assert.equal(otherAfter.status, 200)
      assert.ok((await after.json()).count < count)
      assert.ok((await otherAfter.json()).count >= otherCount)
    }
    if (options.has('--inventory')) {
      phase = 'injected inventory lookup and privilege denial'
      const stock = `/inventory/${username}-unknown-stock`
      const guest = await request(stock, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const missing = await request(stock, 'GET')
      assert.equal(missing.status, 404)
      assert.equal((await missing.json()).errorKey, 'inventory.error.stockNotFound')
      const denied = await request(stock, 'PUT', { type: 'set', quantity: 10 })
      assert.equal(denied.status, 403)
      assert.equal((await denied.json()).errorKey, 'inventory.error.forbidden')
      const ledger = await request(`${stock}/movements?page=1&limit=1`, 'GET')
      assert.equal(ledger.status, 200)
      assert.deepEqual(await ledger.json(), { data: [], total: 0, page: 1, limit: 1 })
    }
    if (options.has('--order')) {
      phase = 'injected order authentication and draft validation'
      const orders = '/orders'
      const guest = await request(orders, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'order.error.unauthorized')
      const item = {
        productId: `${username}-unknown-product`,
        name: `${username}-order`,
        price: 0.01,
      }
      const invalid = await request(orders, 'POST', { items: [{ ...item, quantity: 1.5 }] })
      assert.equal(invalid.status, 400)
      assert.equal((await invalid.json()).errorKey, 'order.error.invalidItem')
      const missing = await request(orders, 'POST', { items: [{ ...item, quantity: 1 }] })
      assert.equal(missing.status, 400)
      assert.equal((await missing.json()).errorKey, 'order.error.unknownProduct')
    }
    if (options.has('--resource-template')) {
      phase = 'injected private template CRUD and substitution'
      const templates = '/resource-templates'
      const guest = await request(templates, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const input = {
        resourceType: `${username}-template-type`,
        slug: `${username}-template`,
        name: `${username}-name`,
        description: `${username}-description`,
        snapshot: { label: '{{label}}', nested: ['{{ enabled }}', '{{missing}}', 7] },
        variables: [
          { name: 'label', defaultValue: 'rust-default' },
          { name: 'enabled', required: true },
        ],
        tags: ['rust-template'],
      }
      const created = await request(templates, 'POST', { ...input, createdBy: randomUUID() })
      assert.equal(created.status, 201)
      const template = await created.json()
      assert.deepEqual(template, {
        ...input,
        id: template.id,
        createdBy: user.id,
        version: 1,
        isPublic: false,
        createdAt: template.createdAt,
        updatedAt: template.updatedAt,
      })
      assert.ok(Number.isFinite(Date.parse(template.createdAt)))
      const path = `${templates}/${template.id}`
      const instantiate = `${path}/instantiate`
      const owned = await request(path, 'GET')
      assert.equal(owned.status, 200)
      assert.deepEqual(await owned.json(), template)
      const filter = `${templates}?resourceType=${input.resourceType}&createdBy=${user.id}&limit=1`
      const mine = await request(filter, 'GET')
      assert.equal(mine.status, 200)
      assert.deepEqual(await mine.json(), { data: [template], total: 1, limit: 1, offset: 0 })
      const hidden = await requestAsStranger(filter, 'GET')
      assert.equal(hidden.status, 200)
      assert.deepEqual(await hidden.json(), { data: [], total: 0, limit: 1, offset: 0 })
      for (const [target, method] of [
        [path, 'GET'],
        [instantiate, 'POST'],
      ]) {
        const denied = await requestAsStranger(target, method)
        assert.equal(denied.status, 404)
        assert.equal((await denied.json()).errorKey, 'template.error.notFound')
      }
      const denied = await requestAsStranger(path, 'PATCH', { name: `${username}-foreign` })
      assert.equal(denied.status, 403)
      assert.equal((await denied.json()).errorKey, 'template.error.forbidden')

      const rendered = await request(instantiate, 'POST', { variables: { enabled: false } })
      assert.equal(rendered.status, 200)
      assert.deepEqual(await rendered.json(), {
        payload: { label: 'rust-default', nested: ['false', '{{missing}}', 7] },
        resolvedVariables: { label: 'rust-default', enabled: false },
        missingVariables: ['missing'],
      })
      const changes = { name: `${username}-renamed`, description: null }
      const updated = await request(path, 'PATCH', changes)
      assert.equal(updated.status, 200)
      const saved = await updated.json()
      assert.deepEqual(saved, { ...template, ...changes, version: 2, updatedAt: saved.updatedAt })
      assert.equal((await request(path, 'DELETE')).status, 204)
      const removed = await request(path, 'GET')
      assert.equal(removed.status, 404)
      assert.equal((await removed.json()).errorKey, 'template.error.notFound')
    }
    if (options.has('--project')) {
      phase = 'injected owner project and configuration persistence'
      const projects = '/projects'
      const guest = await request(projects, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'user.error.unauthorized')
      const draft = {
        name: `${username}-project`,
        projectType: 'full-stack',
        framework: 'react',
        packages: ['rust-fixture-package'],
        productionRegion: 'eu',
      }
      const created = await request(projects, 'POST', draft)
      assert.equal(created.status, 201)
      const project = await created.json()
      assert.equal(project.userId, user.id)
      assert.equal(project.slug, draft.name)
      for (const [key, value] of Object.entries(draft)) assert.deepEqual(project[key], value)
      assert.equal(project.sandboxStatus, 'stopped')
      const path = `${projects}/${project.id}`
      const own = await request(projects, 'GET')
      assert.equal(own.status, 200)
      assert.deepEqual(await own.json(), [project])
      const hidden = await requestAsStranger(projects, 'GET')
      assert.equal(hidden.status, 200)
      assert.deepEqual(await hidden.json(), [])
      const denied = await requestAsStranger(path, 'PATCH', { name: `${username}-other` })
      assert.equal(denied.status, 403)
      assert.equal((await denied.json()).errorKey, 'project.error.forbidden')

      const base = { settings: { nested: { original: true } }, envVars: { RUST_BASE: 'rust-base' } }
      const seed = await request(path, 'PATCH', base)
      assert.equal(seed.status, 200)
      const extras = {
        settings: { nested: { updated: true }, verified: true },
        envVars: { RUST_EXTRA: 'rust-extra' },
      }
      const updated = await request(path, 'PATCH', extras)
      assert.equal(updated.status, 200)
      const saved = await updated.json()
      assert.deepEqual(saved.settings, extras.settings)
      assert.deepEqual(saved.envVars, { ...base.envVars, ...extras.envVars })
      assert.equal(saved.sandboxStatus, 'stopped')
      const persisted = await request(path, 'GET')
      assert.equal(persisted.status, 200)
      assert.equal(persisted.headers.get('cache-control'), 'no-store')
      assert.deepEqual(await persisted.json(), saved)
      assert.equal((await request(path, 'DELETE')).status, 204)
      const removed = await request(path, 'GET')
      assert.equal(removed.status, 403)
      assert.equal((await removed.json()).errorKey, 'project.error.forbidden')
    }
    if (options.has('--message')) {
      phase = 'injected direct message participant access'
      const threads = '/message-threads'
      const guest = await request(threads, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const recipient = createJWTAuthClient(clientOptions)
      try {
        const name = `rust-${randomUUID()}`
        const { user: partner } = await recipient.register({
          username: name,
          email: `${name}@example.test`,
          password: randomUUID(),
        })
        const token = recipient.getAccessToken()
        assert.ok(typeof token === 'string' && token.length > 0)
        const asRecipient = (path, method, data) =>
          requestWithHeaders({ authorization: `Bearer ${token}` }, path, method, data)
        const started = await request(threads, 'POST', { participantId: partner.id })
        assert.equal(started.status, 201)
        const thread = await started.json()
        assert.deepEqual(
          [thread.participantAId, thread.participantBId],
          [user.id, partner.id].sort(),
        )
        const reopened = await asRecipient(threads, 'POST', { participantId: user.id })
        assert.equal(reopened.status, 201)
        assert.deepEqual(await reopened.json(), thread)
        const path = `${threads}/${thread.id}`
        const messages = `${path}/messages`
        for (const target of [path, messages]) {
          const denied = await requestAsStranger(target, 'GET')
          assert.equal(denied.status, 403)
          assert.equal((await denied.json()).errorKey, 'message.error.notParticipant')
        }

        const body = `${username}-direct-message`
        const sent = await request(messages, 'POST', { body })
        assert.equal(sent.status, 201)
        const message = await sent.json()
        assert.equal(message.threadId, thread.id)
        assert.equal(message.senderId, user.id)
        assert.equal(message.body, body)
        const listed = await asRecipient(`${messages}?limit=1`, 'GET')
        assert.equal(listed.status, 200)
        assert.equal(listed.headers.get('cache-control'), 'no-store')
        assert.deepEqual(await listed.json(), { data: [message], limit: 1 })
        const unreadPath = `${threads}/unread-count`
        const unread = await asRecipient(unreadPath, 'GET')
        assert.equal(unread.status, 200)
        assert.deepEqual(await unread.json(), { unreadCount: 1 })
        assert.equal((await asRecipient(`${path}/read`, 'POST')).status, 204)
        const cleared = await asRecipient(unreadPath, 'GET')
        assert.equal(cleared.status, 200)
        assert.deepEqual(await cleared.json(), { unreadCount: 0 })
        assert.equal((await request(`${threads}/messages/${message.id}`, 'DELETE')).status, 204)
        await recipient.logout()
      } finally {
        recipient.destroy()
      }
    }
    if (options.has('--review')) {
      phase = 'injected public review rating and helpful vote'
      const resourceType = 'rust-review-fixture'
      const resourceId = `${username}-review-target`
      const reviews = `/${resourceType}/${resourceId}/reviews`
      const rating = `${reviews}/rating`
      const empty = { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }
      const initial = await request(rating, 'GET', undefined, false)
      assert.equal(initial.status, 200)
      assert.deepEqual(await initial.json(), empty)
      const input = { rating: 4, title: `${username}-review`, body: `${username}-feedback` }
      const guest = await request(reviews, 'POST', input, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const created = await request(reviews, 'POST', input)
      assert.equal(created.status, 201)
      const review = await created.json()
      assert.equal(review.userId, user.id)
      assert.equal(review.resourceType, resourceType)
      assert.equal(review.resourceId, resourceId)
      assert.equal(review.rating, input.rating)
      assert.equal(review.helpful, 0)
      const path = `/reviews/${review.id}`
      const helpful = `${path}/helpful`
      assert.equal((await request(helpful, 'POST', undefined, false)).status, 401)
      assert.equal((await requestAsStranger(helpful, 'POST')).status, 204)
      assert.equal((await requestAsStranger(helpful, 'POST')).status, 204)
      const published = await request(path, 'GET', undefined, false)
      assert.equal(published.status, 200)
      const visible = await published.json()
      assert.equal(visible.id, review.id)
      assert.equal(visible.helpful, 1)
      const stats = await request(rating, 'GET', undefined, false)
      assert.equal(stats.status, 200)
      assert.deepEqual(await stats.json(), {
        average: 4,
        count: 1,
        distribution: { ...empty.distribution, 4: 1 },
      })
      assert.equal((await request(path, 'DELETE')).status, 204)
      const restored = await request(rating, 'GET', undefined, false)
      assert.equal(restored.status, 200)
      assert.deepEqual(await restored.json(), empty)
    }
    if (options.has('--forum-thread')) {
      phase = 'injected forum public read and authenticated create'
      const forum = '/forum-threads'
      const title = `${username}-forum`
      const draft = { title, body: `${title}-body`, category_id: randomUUID() }
      const guest = await request(forum, 'POST', draft, false)
      assert.equal(guest.status, 401)
      assert.equal(typeof (await guest.json()).error, 'string')
      const created = await request(forum, 'POST', {
        ...draft,
        author_id: randomUUID(),
        is_pinned: true,
      })
      assert.equal(created.status, 201)
      const thread = await created.json()
      assert.equal(thread.author_id, user.id)
      for (const [key, value] of Object.entries(draft)) assert.equal(thread[key], value)
      assert.equal(thread.slug, title)
      assert.equal(thread.status, 'open')
      assert.equal(thread.is_pinned, false)
      const list = `${forum}?category_id=${draft.category_id}&limit=1`
      const listed = await request(list, 'GET', undefined, false)
      assert.equal(listed.status, 200)
      assert.deepEqual(await listed.json(), { data: [thread], total: 1 })
      const path = `${forum}/${thread.id}`
      for (const viewCount of [0, 1]) {
        const viewed = await request(path, 'GET', undefined, false)
        assert.equal(viewed.status, 200)
        assert.deepEqual(await viewed.json(), { ...thread, view_count: viewCount })
      }
      const denied = await requestAsStranger(path, 'PUT', { title: `${username}-other` })
      assert.equal(denied.status, 404)
      assert.deepEqual(await denied.json(), { error: 'Thread not found' })
      assert.equal((await request(path, 'DELETE')).status, 204)
      const removed = await request(list, 'GET', undefined, false)
      assert.equal(removed.status, 200)
      assert.deepEqual(await removed.json(), { data: [], total: 0 })
    }
    if (options.has('--ai-conversation')) {
      phase = 'injected AI conversation ownership and history'
      const name = `${username}-conversation`
      const created = await request('/projects', 'POST', { name, projectType: 'api' })
      assert.equal(created.status, 201)
      const project = await created.json()
      const projectPath = `/projects/${project.id}`
      const chat = `${projectPath}/chat`
      const context = `${chat}/context`
      const guest = await request(chat, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'conversation.error.unauthorized')
      for (const [path, method] of [
        [chat, 'GET'],
        [chat, 'DELETE'],
        [context, 'GET'],
      ]) {
        const denied = await requestAsStranger(path, method)
        assert.equal(denied.status, 403)
        assert.equal((await denied.json()).errorKey, 'conversation.error.forbidden')
      }
      const initial = await request(chat, 'GET')
      assert.equal(initial.status, 200)
      assert.deepEqual(await initial.json(), { messages: [] })
      const noContext = await request(context, 'GET')
      assert.equal(noContext.status, 404)
      assert.equal((await noContext.json()).errorKey, 'conversation.error.notFound')
      const missing = await request(chat, 'POST', {})
      assert.equal(missing.status, 400)
      assert.equal((await missing.json()).errorKey, 'conversation.error.messageRequired')

      // The matrix explicitly disables the conversation provider for this fixture.
      if (process.env.MOLECULE_AI_CONVERSATION_PROVIDER === '') {
        phase = 'injected AI conversation stream with provider disabled'
        const message = `${username}-offline-message`
        const sent = await request(chat, 'POST', { message })
        assert.equal(sent.status, 200)
        assert.match(sent.headers.get('content-type'), /^text\/event-stream\b/)
        const events = (await sent.text())
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => JSON.parse(line.slice(5)))
        assert.deepEqual(
          events.map(({ type }) => type),
          ['conversation', 'error', 'done'],
        )
        assert.equal(events[1].errorKey, 'conversation.error.aiNotConfigured')
        const persisted = await request(chat, 'GET')
        assert.equal(persisted.status, 200)
        const { messages } = await persisted.json()
        assert.equal(messages.length, 1)
        assert.equal(messages[0].role, 'user')
        assert.equal(messages[0].content, message)
        assert.ok(Number.isFinite(Date.parse(messages[0].timestamp)))
        const saved = await request(context, 'GET')
        assert.equal(saved.status, 200)
        const conversation = await saved.json()
        assert.equal(conversation.id, events[0].id)
        assert.equal(conversation.projectId, project.id)
        assert.deepEqual(conversation.messages, messages)
      }
      assert.equal((await request(chat, 'DELETE')).status, 204)
      const cleared = await request(chat, 'GET')
      assert.equal(cleared.status, 200)
      assert.deepEqual(await cleared.json(), { messages: [] })
      assert.equal((await request(projectPath, 'DELETE')).status, 204)
    }
    if (options.has('--firmware')) {
      phase = 'injected firmware owner artifacts and device denial'
      const firmware = '/firmware'
      const guest = await request(firmware, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal(typeof (await guest.json()).error, 'string')
      const input = {
        version: `${username}-firmware`,
        device_type: `${username}-device`,
        release_notes: `${username}-release`,
        download_url: `https://example.test/${username}-firmware.bin`,
        checksum: `${username}-checksum`,
        file_size: '42',
      }
      const invalid = await request(firmware, 'POST', {
        ...input,
        download_url: 'file:///rust-fixture.bin',
      })
      assert.equal(invalid.status, 400)
      assert.deepEqual((await invalid.json()).errors, [
        { field: 'download_url', message: 'Invalid HTTP download URL', code: 'invalid_format' },
      ])
      const created = await request(firmware, 'POST', input)
      assert.equal(created.status, 201)
      const draft = await created.json()
      assert.deepEqual(draft, {
        ...input,
        id: draft.id,
        file_size: 42,
        owner_id: user.id,
        status: 'draft',
        released_at: null,
        created_at: draft.created_at,
        updated_at: draft.updated_at,
      })
      assert.ok(Number.isFinite(Date.parse(draft.created_at)))
      const path = `${firmware}/${draft.id}`
      const publication = `${path}/publish`
      for (const [target, method] of [
        [path, 'GET'],
        [publication, 'POST'],
      ]) {
        const foreign = await requestAsStranger(target, method)
        assert.equal(foreign.status, 404)
        assert.deepEqual(await foreign.json(), { error: 'Firmware version not found.' })
      }
      const changes = { release_notes: `${username}-updated`, file_size: 43 }
      const updated = await request(path, 'PUT', changes)
      assert.equal(updated.status, 200)
      const edited = await updated.json()
      assert.deepEqual(edited, { ...draft, ...changes, updated_at: edited.updated_at })
      const released = await request(publication, 'POST')
      assert.equal(released.status, 200)
      const published = await released.json()
      assert.deepEqual(published, {
        ...edited,
        status: 'published',
        released_at: published.released_at,
        updated_at: published.updated_at,
      })
      assert.ok(Number.isFinite(Date.parse(published.released_at)))
      const stored = await request(path, 'GET')
      assert.equal(stored.status, 200)
      assert.deepEqual(await stored.json(), published)
      const list = await request(
        `${firmware}?device_type=${input.device_type}&status=published`,
        'GET',
      )
      assert.equal(list.status, 200)
      assert.deepEqual(await list.json(), [published])

      const report = `${firmware}/rollouts/${randomUUID()}/devices/${randomUUID()}/status`
      for (const authenticated of [false, true]) {
        const denied = await request(report, 'POST', { status: 'completed' }, authenticated)
        assert.equal(denied.status, 401)
        assert.deepEqual(await denied.json(), { error: 'Invalid device token.' })
      }
    }
    if (options.has('--wiki-page')) {
      phase = 'injected wiki validation and space access'
      const pages = '/pages'
      const spaceId = randomUUID()
      const slug = `${username}-wiki`
      const guest = await request(`${pages}?space_id=${spaceId}`, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal(typeof (await guest.json()).error, 'string')
      const required = await request(pages, 'GET')
      assert.equal(required.status, 400)
      assert.deepEqual(await required.json(), { error: 'space_id is required' })
      const invalid = await request(`${pages}?space_id=${slug}`, 'GET')
      assert.equal(invalid.status, 400)
      assert.deepEqual(await invalid.json(), {
        error: 'Validation failed',
        errors: [{ field: 'space_id', message: 'Invalid UUID', code: 'invalid_format' }],
      })
      const repeated = await request(`${pages}?space_id=${spaceId}&space_id=${spaceId}`, 'GET')
      assert.equal(repeated.status, 400)
      assert.deepEqual(await repeated.json(), {
        error: 'Validation failed',
        errors: [
          {
            field: 'space_id',
            message: 'Invalid input: expected string, received array',
            code: 'invalid_type',
          },
        ],
      })

      // The application provisions trusted spaces. An unknown space cannot be read or written.
      for (const [method, path, data] of [
        ['GET', `${pages}?space_id=${spaceId}`],
        ['GET', `${pages}/by-slug/${spaceId}/${slug}`],
        ['POST', pages, { space_id: spaceId, slug, title: slug, body: `${slug} body` }],
      ]) {
        const missing = await request(path, method, data)
        assert.equal(missing.status, 404)
        assert.deepEqual(await missing.json(), { error: 'Space not found' })
      }
      const pageId = randomUUID()
      for (const path of [`${pages}/${pageId}`, `${pages}/${pageId}/breadcrumbs`]) {
        const missing = await request(path, 'GET')
        assert.equal(missing.status, 404)
        assert.deepEqual(await missing.json(), { error: 'Page not found' })
      }
    }
    if (options.has('--resource-share')) {
      phase = 'injected default Resource Share access'
      const shares = '/resource-shares'
      const links = '/resource-share-links'
      const target = { resourceType: 'rust-fixture-document', resourceId: `${username}-share` }
      const resource = `/${target.resourceType}/${target.resourceId}`
      const rolePath = `${shares}${resource}/role`
      const guest = await request(rolePath, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const role = await request(rolePath, 'GET')
      assert.equal(role.status, 200)
      assert.deepEqual(await role.json(), { role: null })
      for (const rootPath of [shares, links]) {
        const denied = await request(`${rootPath}${resource}`, 'GET')
        assert.equal(denied.status, 403)
        assert.equal((await denied.json()).errorKey, 'share.error.forbidden')
      }
      const resolve = await request(`${links}/resolve/${username}-link`, 'GET', undefined, false)
      assert.equal(resolve.status, 404)
      assert.equal(resolve.headers.get('cache-control'), 'no-store')
      assert.equal((await resolve.json()).errorKey, 'share.error.linkNotFound')

      const grant = { ...target, principalType: 'user', principalId: user.id, role: 'viewer' }
      const link = { ...target, role: 'viewer' }
      const id = randomUUID()
      for (const [method, path, data] of [
        ['POST', shares, grant],
        ['PATCH', `${shares}/${id}`, { role: 'editor' }],
        ['DELETE', `${shares}/${id}`],
        ['POST', links, link],
        ['DELETE', `${links}/${id}`],
      ]) {
        assert.equal((await request(path, method, data)).status, 404)
      }
      const unchanged = await request(rolePath, 'GET')
      assert.equal(unchanged.status, 200)
      assert.deepEqual(await unchanged.json(), { role: null })
    }
    if (options.has('--grade')) {
      phase = 'injected grade authentication'
      const guest = await request('/grades', 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const ownGrades = await request('/grades?perPage=1', 'GET')
      assert.equal(ownGrades.status, 200)
      assert.deepEqual(await ownGrades.json(), { data: [], page: 1, perPage: 1 })
    }
    if (options.has('--version-history')) {
      phase = 'injected version history without an owner resolver'
      const versions = `/rust-fixture-document/${username}-versioned/versions`
      const guest = await request(versions, 'GET', undefined, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      for (const [method, path, data] of [
        ['POST', versions, { snapshot: { title: username }, reason: 'rust-version-fixture' }],
        ['GET', versions],
        ['GET', `${versions}/count`],
        ['GET', `${versions}/1`],
      ]) {
        const denied = await request(path, method, data)
        assert.equal(denied.status, 404)
        assert.equal((await denied.json()).errorKey, 'versionHistory.error.notFound')
      }
    }
    if (options.has('--trash')) {
      phase = 'injected trash owner listing and restore configuration'
      const resourceType = 'rust-fixture-document'
      const resourceId = `${username}-trashed`
      const snapshot = { title: username, published: false }
      const reason = 'rust-trash-fixture'
      const trashed = `/${resourceType}/${resourceId}/trash`
      const guest = await request(trashed, 'POST', { snapshot, reason }, false)
      assert.equal(guest.status, 401)
      assert.equal((await guest.json()).errorKey, 'resource.error.unauthorized')
      const created = await request(trashed, 'POST', { snapshot, reason, userId: randomUUID() })
      assert.equal(created.status, 201)
      const item = await created.json()
      assert.equal(item.resourceType, resourceType)
      assert.equal(item.resourceId, resourceId)
      assert.equal(item.userId, user.id)
      assert.deepEqual(item.snapshot, snapshot)
      assert.equal(item.reason, reason)
      assert.equal(item.restoredAt, null)
      assert.equal(item.purgedAt, null)
      assert.ok(Number.isFinite(Date.parse(item.trashedAt)))

      const path = `/trash/${item.id}`
      const restore = `${path}/restore`
      const purge = `${path}/purge`
      for (const [method, target] of [
        ['GET', path],
        ['POST', restore],
        ['POST', purge],
      ]) {
        const denied = await requestAsStranger(target, method)
        assert.equal(denied.status, 404)
        assert.equal((await denied.json()).errorKey, 'trash.error.notFound')
      }
      const list = `/trash?resourceType=${resourceType}&limit=1`
      const own = await request(list, 'GET')
      assert.equal(own.status, 200)
      assert.deepEqual(await own.json(), { data: [item], total: 1, limit: 1, offset: 0 })
      const other = await requestAsStranger(`${list}&userId=${user.id}`, 'GET')
      assert.equal(other.status, 200)
      assert.deepEqual(await other.json(), { data: [], total: 0, limit: 1, offset: 0 })
      const unconfigured = await request(restore, 'POST')
      assert.equal(unconfigured.status, 501)
      assert.equal((await unconfigured.json()).errorKey, 'trash.error.noRestoreHandler')
      const unchanged = await request(path, 'GET')
      assert.equal(unchanged.status, 200)
      assert.deepEqual(await unchanged.json(), item)

      phase = 'injected trash owner purge and inactive listing'
      const purged = await request(purge, 'POST')
      assert.equal(purged.status, 200)
      const inactiveItem = await purged.json()
      assert.ok(Number.isFinite(Date.parse(inactiveItem.purgedAt)))
      assert.deepEqual(inactiveItem, { ...item, purgedAt: inactiveItem.purgedAt })
      const count = await request(`/trash/count?resourceType=${resourceType}`, 'GET')
      assert.equal(count.status, 200)
      assert.deepEqual(await count.json(), { total: 0 })
      const inactive = await request(`${list}&includeInactive=1`, 'GET')
      assert.equal(inactive.status, 200)
      assert.deepEqual(await inactive.json(), {
        data: [inactiveItem],
        total: 1,
        limit: 1,
        offset: 0,
      })
      const repeated = await request(purge, 'POST')
      assert.equal(repeated.status, 404)
      assert.equal((await repeated.json()).errorKey, 'trash.error.notFound')
      const resolved = await request(restore, 'POST')
      assert.equal(resolved.status, 409)
      assert.equal((await resolved.json()).errorKey, 'trash.error.alreadyResolved')
    }
    phase = 'API key ownership and one-time delivery'
    const keys = '/api-keys'
    const input = { name: username, scopes: ['read'] }
    assert.equal((await request(keys, 'GET', undefined, false)).status, 401)
    assert.equal((await request(keys, 'POST', input, false)).status, 401)
    const issued = await request(keys, 'POST', input)
    assert.equal(issued.status, 201)
    const initial = await issued.json()
    assert.ok(initial.plaintext?.startsWith('sk_'))
    const key = `${keys}/${initial.apiKey.id}`

    const foreignList = await requestAsStranger(keys, 'GET')
    assert.equal(foreignList.status, 200)
    assert.deepEqual(await foreignList.json(), [])
    for (const [path, method] of [
      [`${key}/rotate`, 'POST'],
      [key, 'DELETE'],
    ]) {
      assert.equal((await request(path, method, undefined, false)).status, 401)
      const denied = await requestAsStranger(path, method)
      assert.equal(denied.status, 404)
      assert.equal((await denied.json()).errorKey, 'resource.error.notFound')
    }

    const rotated = await request(`${key}/rotate`, 'POST')
    assert.equal(rotated.status, 201)
    const replacement = await rotated.json()
    assert.ok(replacement.plaintext?.startsWith('sk_'))
    assert.ok(replacement.plaintext !== initial.plaintext)
    assert.notEqual(replacement.apiKey.id, initial.apiKey.id)
    assert.deepEqual(replacement.apiKey.scopes, input.scopes)

    const listed = await request(keys, 'GET')
    assert.equal(listed.status, 200)
    const metadata = await listed.json()
    assert.equal(metadata.length, 2)
    const serialized = JSON.stringify(metadata)
    for (const delivery of [initial, replacement]) {
      assert.ok(!serialized.includes(delivery.plaintext))
      const row = metadata.find(({ id }) => id === delivery.apiKey.id)
      assert.ok(row)
      assert.equal(row.user_id, user.id)
      assert.equal(typeof row.revoked_at === 'string', delivery === initial)
      for (const record of [row, delivery.apiKey]) {
        assert.ok(!Object.hasOwn(record, 'plaintext'))
        assert.ok(!Object.hasOwn(record, 'hashed_token'))
        assert.ok(!JSON.stringify(record).includes(delivery.plaintext))
      }
    }
    const revoke = await request(`${keys}/${replacement.apiKey.id}`, 'DELETE')
    assert.equal(revoke.status, 200)
    assert.deepEqual(await revoke.json(), { success: true })
    phase = 'owner isolation fixture logout'
    await stranger.logout()
    if (options.has('--room-type')) {
      phase = 'injected room-type public catalog and denied writes'
      const list = await request(`${roomTypePath}?propertyId=${username}`, 'GET', undefined, false)
      assert.equal(list.status, 200)
      assert.deepEqual(await list.json(), { data: [], total: 0, page: 1, limit: 20 })
      const path = `${roomTypePath}/${randomUUID()}`
      const missing = await request(path, 'GET', undefined, false)
      assert.equal(missing.status, 404)
      assert.equal((await missing.json()).errorKey, 'roomType.error.notFound')
      const draft = {
        propertyId: `${username}-property`,
        name: `${username}-room`,
        capacity: 4,
        baseRateCents: 12345,
        currency: 'USD',
        totalUnits: 7,
      }
      for (const [method, target, body] of [
        ['POST', roomTypePath, draft],
        ['PATCH', path, { active: false }],
        ['DELETE', path],
      ]) {
        const guest = await request(target, method, body, false)
        assert.equal(guest.status, 401)
        assert.equal((await guest.json()).errorKey, 'roomType.error.unauthorized')
        const denied = await requestWithHeaders(
          { ...refreshedHeaders, 'x-is-admin': 'true', 'x-role': 'admin' },
          target,
          method,
          body,
        )
        assert.equal(denied.status, 403)
        assert.equal((await denied.json()).errorKey, 'roomType.error.forbidden')
      }
      const adminIdPath = process.env.MOLECULE_RUST_FIXTURE_ROOM_ADMIN_ID
      if (adminIdPath) {
        phase = 'registering a room-type operator fixture'
        const operator = createJWTAuthClient(clientOptions)
        try {
          const { user: account } = await operator.register(roomTypeFixtureAccount())
          if (options.has('--grade')) {
            phase = 'injected grade operator before trusted grant'
            const token = operator.getAccessToken()
            assert.ok(typeof token === 'string' && token.length > 0)
            const denied = await requestWithHeaders(
              { authorization: `Bearer ${token}` },
              '/grades',
              'POST',
              {},
            )
            assert.equal(denied.status, 403)
            assert.equal((await denied.json()).errorKey, 'grade.error.forbidden')
          }
          await operator.logout()
          await writeFile(adminIdPath, account.id, { mode: 0o600, flag: 'wx' })
        } finally {
          operator.destroy()
        }
      }
    }
    if (options.has('--subscriber')) {
      phase = 'injected subscriber administration denies unprivileged access'
      const subscription = { channel: 'email', address: `${username}-subscriber@example.test` }
      for (const [method, data] of [['GET'], ['POST', subscription]]) {
        assert.equal((await request('/subscribers', method, data, false)).status, 401)
        const denied = await request('/subscribers', method, data)
        assert.equal(denied.status, 403)
        assert.ok((await denied.json()).errorKey === 'subscriber.error.forbidden')
      }

      phase = 'injected public subscriber links reject invalid capabilities'
      const invalidCapability = `${username}-capability`
      for (const [method, action, errorKey] of [
        ['GET', 'confirm', 'subscriber.error.invalidToken'],
        ['POST', 'unsubscribe', 'subscriber.error.unsubscribeTokenInvalid'],
      ]) {
        const response = await request(
          `/subscribers/${action}/${invalidCapability}`,
          method,
          undefined,
          false,
        )
        assert.equal(response.status, 404)
        assert.equal(response.headers.get('cache-control'), 'no-store')
        assert.ok((await response.json()).errorKey === errorKey)
      }
    }
    if (options.has('--product')) {
      phase = 'injected product catalog permits public paginated reads'
      const published = await request('/products?page=2&perPage=4', 'GET', undefined, false)
      assert.equal(published.status, 200)
      const { data, page, perPage } = await published.json()
      assert.ok(Array.isArray(data))
      assert.ok(data.length <= 4)
      assert.equal(page, 2)
      assert.equal(perPage, 4)

      const productPath = `/products/${randomUUID()}`
      const variants = `${productPath}/variants`
      const missing = await request(variants, 'GET', undefined, false)
      assert.equal(missing.status, 404)
      assert.ok((await missing.json()).errorKey === 'product.error.notFound')

      phase = 'injected product and variant writes require management access'
      const product = { name: `${username}-product`, price: 1499 }
      const variant = { name: `${username}-variant`, sku: `${username}-variant`, price: 1599 }
      assert.equal((await request('/products', 'POST', product, false)).status, 401)
      for (const [method, path, body] of [
        ['POST', '/products', product],
        ['PATCH', productPath, { price: 1899 }],
        ['DELETE', productPath],
        ['POST', variants, variant],
      ]) {
        const denied = await request(path, method, body)
        assert.equal(denied.status, 403)
        assert.ok((await denied.json()).errorKey === 'product.error.forbidden')
      }
    }
    if (options.has('--resources')) {
      phase = 'injected bookmark resource'
      const saved = await request('/bookmarks', 'POST', {
        resourceType: 'post',
        resourceId: username,
        folder: 'rust-fixtures',
      })
      assert.equal(saved.status, 201)
      assert.equal((await saved.json()).userId, user.id)
      const checked = await request(`/bookmarks/check/post/${username}`, 'GET')
      assert.deepEqual(await checked.json(), { bookmarked: true })
      assert.equal((await request(`/bookmarks/post/${username}`, 'DELETE')).status, 204)

      phase = 'injected notification-preferences resource'
      const preferences = await request('/me/notification-preferences', 'PUT', {
        'rust-order.shipped': { email: false, inApp: true },
      })
      assert.equal(preferences.status, 200)
      const loaded = await request('/me/notification-preferences', 'GET')
      assert.deepEqual((await loaded.json()).preferences['rust-order.shipped'], {
        email: false,
        push: true,
        sms: true,
        inApp: true,
      })

      phase = 'injected notification center resource'
      const unread = await request('/notifications/unread-count', 'GET')
      assert.equal(unread.status, 200)
      assert.deepEqual(await unread.json(), { count: 0 })
      const notificationPreference = await request('/notifications/preferences', 'PUT', {
        sms: true,
        channels: { 'rust-orders': false },
      })
      assert.equal(notificationPreference.status, 204)
      const notificationSettings = await request('/notifications/preferences', 'GET')
      assert.deepEqual(await notificationSettings.json(), {
        email: true,
        push: true,
        sms: true,
        channels: { 'rust-orders': false },
      })

      phase = 'injected follow and reaction resources'
      const projectTarget = `/project/${username}`
      let target = projectTarget
      let articlePath
      if (options.has('--article')) {
        phase = 'article attachment fixture and parent policy'
        const created = await request('/articles', 'POST', {
          title: `${username}-attachments`,
          body: `${username} attachment fixture`,
          status: 'published',
        })
        assert.equal(created.status, 201)
        const article = await created.json()
        assert.equal(article.status, 'published')
        target = `/article/${article.id}`
        articlePath = `/articles/${article.slug}`
        const unknownReaction = await request(`${projectTarget}/reactions`, 'POST', {
          type: 'like',
        })
        assert.equal(unknownReaction.status, 404)
        assert.equal((await unknownReaction.json()).errorKey, 'resource.error.notFound')
        const unknownComment = await request(`${projectTarget}/comments`, 'POST', {
          body: 'Rust comment',
        })
        assert.equal(unknownComment.status, 404)
        assert.equal((await unknownComment.json()).errorKey, 'resource.error.notFound')
        phase = 'injected follow and reaction resources'
      }
      const following = await request(`/follow${target}`, 'POST')
      assert.equal(following.status, 201)
      assert.equal((await following.json()).followerId, user.id)
      const followers = await request(`${target}/followers`, 'GET', undefined, false)
      assert.equal((await followers.json()).total, 1)
      assert.equal((await request(`/follow${target}`, 'DELETE')).status, 204)
      const reaction = await request(`${target}/reactions`, 'POST', { type: 'like' })
      assert.equal(reaction.status, 201)
      const summary = await request(`${target}/reactions`, 'GET')
      assert.deepEqual(await summary.json(), {
        total: 1,
        counts: { like: 1 },
        userReactions: ['like'],
      })
      assert.equal((await request(`${target}/reactions`, 'DELETE')).status, 204)

      phase = 'injected threaded comments'
      assert.equal(
        (await request(`${target}/comments`, 'POST', { body: 'Rust comment' }, false)).status,
        401,
      )
      const topLevel = await request(`${target}/comments`, 'POST', { body: 'Rust comment' })
      assert.equal(topLevel.status, 201)
      assert.equal(topLevel.headers.get('ratelimit-limit'), '100')
      const comment = await topLevel.json()
      assert.ok(Number.isInteger(comment.number) && comment.number > 0)
      assert.equal(comment.author.id, user.id)
      const reply = await request(`${target}/comments`, 'POST', {
        body: 'Rust reply',
        parentId: comment.id,
      })
      assert.equal(reply.status, 201)
      assert.equal((await reply.json()).parentId, comment.id)
      const commentPath = `/comments/${comment.id}`
      const invalidCommentParent = await request(`/0invalid/${username}/comments`, 'GET')
      assert.equal(invalidCommentParent.status, 400)
      assert.equal((await invalidCommentParent.json()).errorKey, 'comment.error.missingResource')
      const deniedCommentEdit = await requestAsStranger(commentPath, 'PUT', {
        body: 'Rust forbidden comment edit',
      })
      assert.equal(deniedCommentEdit.status, 403)
      assert.equal((await deniedCommentEdit.json()).errorKey, 'comment.error.forbidden')
      const missingReplyParent = await request(`/comments/${randomUUID()}/replies`, 'GET')
      assert.equal(missingReplyParent.status, 404)
      assert.equal((await missingReplyParent.json()).errorKey, 'resource.error.notFound')
      const editedComment = await request(commentPath, 'PUT', { body: 'Rust edited comment' })
      assert.equal(editedComment.status, 200)
      assert.equal(editedComment.headers.get('ratelimit-limit'), '100')
      assert.equal((await editedComment.json()).body, 'Rust edited comment')
      assert.equal(
        (await (await request(`${commentPath}/replies`, 'GET', undefined, false)).json()).total,
        1,
      )
      assert.equal(
        (await (await request(`${target}/comments/count`, 'GET', undefined, false)).json()).count,
        2,
      )
      const deletedComment = await request(commentPath, 'DELETE')
      assert.equal(deletedComment.status, 204)
      assert.equal(deletedComment.headers.get('ratelimit-limit'), '100')
      assert.equal(
        (await (await request(`${target}/comments/count`, 'GET', undefined, false)).json()).count,
        0,
      )
      if (articlePath) assert.equal((await request(articlePath, 'DELETE')).status, 204)

      phase = 'injected AI model catalog'
      assert.equal((await request('/ai/models', 'GET', undefined, false)).status, 401)
      const catalog = await request('/ai/models', 'GET')
      assert.equal(catalog.status, 200)
      const { models } = await catalog.json()
      assert.deepEqual(
        [...new Set(models.map((model) => model.provider))].sort(),
        options.has('--all-ai')
          ? [
              'alibaba',
              'anthropic',
              'deepseek',
              'google',
              'minimax',
              'moonshot',
              'openai',
              'xai',
              'zhipu',
            ]
          : ['anthropic', 'deepseek', 'openai', 'xai'],
      )
      assert.ok(models.every((model) => typeof model.id === 'string'))

      phase = 'injected billing routes'
      const tiers = await request('/billing/tiers', 'GET', undefined, false)
      assert.equal(tiers.status, 200)
      const pricing = (await tiers.json()).data
      assert.deepEqual(
        pricing.map((tier) => [tier.key, tier.prices[0].price, tier.prices[0].stripePriceId]),
        [
          ['free', '$0', null],
          ['rust-pro', '$12/mo', null],
        ],
      )
      assert.equal((await request('/billing/status', 'GET', undefined, false)).status, 401)
      const billing = await request('/billing/status', 'GET')
      assert.equal(billing.status, 200)
      assert.deepEqual(await billing.json(), {
        planKey: 'free',
        category: 'free',
        name: 'Free',
        limits: {},
        isFree: true,
      })
      const checkout = await request('/billing/checkout', 'POST', { priceId: 'price_rust_fixture' })
      assert.equal(checkout.status, 503)
      assert.equal((await checkout.json()).code, 'billing.providerUnavailable')
      const verification = await request(`/users/${user.id}/verify-payment/stripe`, 'POST', {
        subscriptionId: 'rust-not-configured',
      })
      assert.equal(verification.status, 503)
      assert.equal((await verification.json()).errorKey, 'user.payment.verificationNotConfigured')
      const webhook = `${baseURL}/users/payment-notification/apple`
      const missingWebhookSecret = await fetch(webhook, { method: 'POST' })
      assert.equal(missingWebhookSecret.status, 401)
      assert.equal((await missingWebhookSecret.json()).errorKey, 'user.error.webhookUnauthorized')
      if (process.env.PAYMENT_NOTIFICATION_SECRET) {
        const authorizedWebhook = await fetch(webhook, {
          method: 'POST',
          headers: {
            'x-payment-notification-secret': process.env.PAYMENT_NOTIFICATION_SECRET,
          },
        })
        assert.equal(authorizedWebhook.status, 200)
        assert.equal(await authorizedWebhook.text(), 'OK')
      }

      phase = 'injected feature flag administration'
      const flag = await request('/flags', 'POST', { key: username, name: 'Rust fixture' })
      assert.equal(flag.status, 201)
      const created = await flag.json()
      assert.equal(created.user_id, user.id)
      assert.equal(created.state, 'off')
      const rules = `/flags/${created.id}/rules`
      assert.equal(
        (await request(rules, 'POST', { attribute: 'plan', operator: 'eq', value: 'rust-pro' }))
          .status,
        201,
      )
      assert.equal((await (await request(rules, 'GET')).json()).length, 1)
      assert.equal((await request(`/flags/${created.id}`, 'DELETE')).status, 204)
    }
    if (options.has('--receipt-payments')) {
      for (const provider of receiptPaymentProviders) {
        phase = `injected ${provider} receipts require provider configuration`
        const verification = await request(`/users/${user.id}/verify-payment/${provider}`, 'POST', {
          receipt: 'rust-scaffold-receipt',
          // An unknown plan prevents vendor calls even if a provider is unexpectedly configured.
          planKey: 'rust-unconfigured-receipt-plan',
        })
        assert.equal(verification.status, 503)
        assert.ok((await verification.json()).errorKey === 'user.payment.verificationNotConfigured')
      }
    }
    if (options.has('--payment-methods')) {
      phase = 'injected saved payment method authorization'
      const methods = '/me/payment-methods'
      const setup = `${methods}/setup-intent`
      for (const [method, path] of [
        ['GET', methods],
        ['POST', setup],
      ]) {
        const guest = await request(path, method, undefined, false)
        assert.equal(guest.status, 401)
        assert.equal((await guest.json()).errorKey, 'paymentMethod.error.unauthorized')
      }
      const list = await request(methods, 'GET')
      assert.equal(list.status, 200)
      assert.deepEqual(await list.json(), [])
      const unknown = `${methods}/${randomUUID()}`
      for (const [method, path] of [
        ['PUT', `${unknown}/default`],
        ['DELETE', unknown],
      ]) {
        const missing = await request(path, method)
        assert.equal(missing.status, 404)
        assert.equal((await missing.json()).errorKey, 'paymentMethod.error.notFound')
      }
      phase = 'injected payment setup requires provider configuration'
      const disabled = await request(setup, 'POST')
      assert.equal(disabled.status, 503)
      assert.equal((await disabled.json()).errorKey, 'config.notConfigured')
    }

    phase = 'two-factor enrollment'
    const path = `/users/${user.id}/verify-two-factor`
    const enrollment = await request(path, 'POST', { action: 'setup' })
    assert.equal(enrollment.status, 200)
    const configured = await enrollment.json()
    assert.ok(configured.QRImageUrl?.startsWith('data:image/png;base64,'))
    const code = authenticatorCode(configured.secret, Date.now() / 1000)
    const activation = await request(path, 'POST', { action: 'enable', token: code })
    assert.equal(activation.status, 200)
    phase = 'two-factor challenge and replay rejection'
    const challenge = await request('/users/log-in', 'POST', { email, password }, false)
    assert.equal(challenge.status, 206)
    assert.deepEqual(await challenge.json(), { twoFactorRequired: true })
    const replay = await request(
      '/users/log-in',
      'POST',
      { email, password, twoFactorToken: code },
      false,
    )
    assert.equal(replay.status, 403)
    assert.equal((await replay.json()).errorKey, 'user.error.invalidTwoFactorToken')
    const nextCode = authenticatorCode(configured.secret, Date.now() / 1000 + 30)
    assert.equal(
      (await client.login({ email, password, twoFactorToken: nextCode })).user.id,
      user.id,
    )

    phase = 'session revocation'
    const sessionToken = client.getAccessToken()
    assert.ok(typeof sessionToken === 'string' && sessionToken.length > 0)
    const sessionHeaders = { authorization: `Bearer ${sessionToken}` }
    const currentProfile = () => fetch(`${baseURL}/users/me`, { headers: sessionHeaders })
    assert.equal((await currentProfile()).status, 200)
    await client.logout()
    assert.equal((await currentProfile()).status, 401)
    const revoked = await fetch(`${baseURL}/users/me`, { headers: refreshedHeaders })
    assert.equal(revoked.status, 401)
    if (options.has('--oauth')) {
      phase = 'injected OAuth authorization exchange and session'
      await verifyOAuth(baseURL)
    }
    console.log('Passed the Molecule auth client contract against the local API.')
  } catch (error) {
    // Client errors can include request or response data carrying a session credential.
    const failure = error instanceof assert.AssertionError ? 'assertion failed' : 'request failed'
    const line =
      error instanceof Error && error.stack?.match(/verify-rust-backend\.mjs:(\d{1,5}):\d+/)?.[1]
    console.error(
      `Rust scaffold client verification failed during ${phase} (${failure}).${line ? ` Check line ${line}.` : ''}`,
    )
    process.exitCode = 1
  } finally {
    stranger?.destroy()
    client.destroy()
  }
}
