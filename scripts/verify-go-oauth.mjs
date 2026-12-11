/** Loopback OAuth protocol fixtures for the Go scaffold verifier. */
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, randomBytes, sign, verify } from 'node:crypto'
import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'
import { URL, URLSearchParams } from 'node:url'

const existingMailbox = 'go-oauth-google@example.test'

const providers = {
  apple: {
    packageName: '@molecule/api-oauth-apple',
    scope: 'name email',
    withoutPKCE: true,
    responseMode: 'form_post',
    email: 'go-oauth-apple@example.test',
    emailVerified: true,
  },
  github: {
    packageName: '@molecule/api-oauth-github',
    scope: 'read:user user:email',
    email: 'go-oauth-github@example.test',
    emailVerified: true,
    profile: { id: 7001, login: 'go-oauth-github', name: 'Go OAuth GitHub', email: null },
  },
  gitlab: {
    packageName: '@molecule/api-oauth-gitlab',
    scope: 'read_user',
    email: 'go-oauth-gitlab@example.test',
    emailVerified: true,
    profile: {
      id: 7002,
      username: 'go-oauth-gitlab',
      name: 'Go OAuth GitLab',
      email: 'go-oauth-gitlab@example.test',
      confirmed_at: '2026-12-01T00:00:00Z',
    },
  },
  google: {
    packageName: '@molecule/api-oauth-google',
    scope: 'openid email profile',
    email: existingMailbox,
    emailVerified: true,
    profile: {
      sub: 'go-oauth-google',
      name: 'Go OAuth Google',
      email: existingMailbox,
      email_verified: true,
    },
  },
  discord: {
    packageName: '@molecule/api-oauth-discord',
    scope: 'identify email',
    email: 'go-oauth-discord@example.test',
    emailVerified: true,
    profile: {
      id: 'go-oauth-discord',
      username: 'go-oauth-discord',
      global_name: 'Go OAuth Discord',
      email: 'go-oauth-discord@example.test',
      verified: true,
    },
  },
  facebook: {
    packageName: '@molecule/api-oauth-facebook',
    scope: 'email,public_profile',
    withoutPKCE: true,
    implicitGrantType: true,
    email: 'go-oauth-facebook@example.test',
    emailVerified: false,
    profile: {
      id: 'go-oauth-facebook',
      name: 'Go OAuth Facebook',
      email: 'go-oauth-facebook@example.test',
    },
    collisionProfile: {
      id: 'go-oauth-facebook-collision',
      email: existingMailbox,
    },
  },
  linkedin: {
    packageName: '@molecule/api-oauth-linkedin',
    scope: 'openid profile email',
    withoutPKCE: true,
    email: 'go-oauth-linkedin@example.test',
    emailVerified: true,
    profile: {
      sub: 'go-oauth-linkedin',
      name: 'Go OAuth LinkedIn',
      email: 'go-oauth-linkedin@example.test',
      email_verified: true,
    },
  },
  microsoft: {
    packageName: '@molecule/api-oauth-microsoft',
    scope: 'openid email profile User.Read',
    responseMode: 'query',
    email: 'go-oauth-microsoft@example.test',
    emailVerified: false,
    profile: {
      id: 'go-oauth-microsoft',
      displayName: 'Go OAuth Microsoft',
      userPrincipalName: 'go-oauth-microsoft@example.test',
    },
    collisionProfile: {
      id: 'go-oauth-microsoft-collision',
      userPrincipalName: existingMailbox,
    },
  },
  slack: {
    packageName: '@molecule/api-oauth-slack',
    scope: 'openid profile email',
    email: 'go-oauth-slack@example.test',
    emailVerified: true,
    profile: {
      ok: true,
      sub: 'go-oauth-slack',
      name: 'Go OAuth Slack',
      email: 'go-oauth-slack@example.test',
      email_verified: true,
    },
  },
  twitter: {
    packageName: '@molecule/api-oauth-twitter',
    scope: 'users.read tweet.read',
    email: 'go-oauth-twitter@example.test',
    emailVerified: false,
    basicAuth: true,
    profileQuery: 'description,profile_image_url',
    profile: {
      data: {
        id: 'go-oauth-twitter',
        username: 'go-oauth-twitter',
        email: 'go-oauth-twitter@example.test',
        verified: true,
      },
    },
    collisionProfile: {
      data: { id: 'go-oauth-twitter-collision', email: existingMailbox, verified: true },
    },
  },
}

export const oauthPackageNames = Object.values(providers).map(({ packageName }) => packageName)

const callbackPath = '/login?go=oauth'
const appleCallback = '/api/users/oauth/apple/callback'
const appleIssuer = 'https://appleid.apple.com'
const appleTeamId = 'go-apple-fixture-team'
const appleClientKeyId = 'go-apple-client-key'
const appleIdentityKeyId = 'go-apple-identity-key'
const challengeFor = (value) => createHash('sha256').update(value).digest('base64url')
const envPrefix = (name) => `OAUTH_${name.toUpperCase()}`
const fixtureValue = () => `go-${randomBytes(20).toString('hex')}`

export const oauthCredentialNames = [
  ...Object.keys(providers).flatMap((name) => [
    `${envPrefix(name)}_CLIENT_ID`,
    `${envPrefix(name)}_CLIENT_SECRET`,
  ]),
  'OAUTH_APPLE_TEAM_ID',
  'OAUTH_APPLE_KEY_ID',
  'OAUTH_APPLE_PRIVATE_KEY',
]

function respond(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value))
}

function validAppleClientSecret(secret, fixture) {
  const parts = secret?.split('.')
  if (parts?.length !== 3) return false
  const [header, payload, signature] = parts
  if (
    !verify(
      'sha256',
      Buffer.from(`${header}.${payload}`),
      {
        key: fixture.appleClientKey,
        dsaEncoding: 'ieee-p1363',
      },
      Buffer.from(signature, 'base64url'),
    )
  )
    return false
  const { alg, kid } = JSON.parse(Buffer.from(header, 'base64url'))
  const claims = JSON.parse(Buffer.from(payload, 'base64url'))
  const now = Math.floor(Date.now() / 1000)
  return (
    alg === 'ES256' &&
    kid === appleClientKeyId &&
    claims.iss === appleTeamId &&
    claims.aud === appleIssuer &&
    claims.sub === fixture.clientId &&
    Number.isSafeInteger(claims.iat) &&
    claims.iat <= now &&
    claims.exp > now &&
    claims.exp - claims.iat === 300
  )
}

function signedAppleIdentity(fixture) {
  const header = { alg: 'RS256', kid: appleIdentityKeyId }
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    iss: appleIssuer,
    aud: fixture.clientId,
    sub: 'go-apple-fixture-person',
    iat: now,
    exp: now + 300,
    email: fixture.email,
    email_verified: 'true',
  }
  const input = [header, claims]
    .map((item) => Buffer.from(JSON.stringify(item)).toString('base64url'))
    .join('.')
  const signature = sign('RSA-SHA256', Buffer.from(input), fixture.appleIdentityPrivateKey)
  return `${input}.${signature.toString('base64url')}`
}

async function answer(request, response, fixtures, appOrigin) {
  const url = new URL(request.url, 'http://127.0.0.1')
  const [, name, operation] = url.pathname.split('/')
  const fixture = Object.hasOwn(fixtures, name) ? fixtures[name] : undefined
  if (!fixture) return respond(response, 404, {})
  const query = operation === 'user' ? fixture.profileQuery : undefined
  const validQuery = query
    ? url.searchParams.size === 1 && url.searchParams.get('user.fields') === query
    : !url.search
  if (!validQuery) return respond(response, 404, {})
  if (operation === 'token' && request.method === 'POST') {
    const form = new URLSearchParams(await text(request))
    const verifier = form.get('code_verifier')
    const basic = Buffer.from(`${fixture.clientId}:${fixture.clientSecret}`).toString('base64')
    const providedSecret = form.get('client_secret')
    const validFormSecret = fixture.appleClientKey
      ? validAppleClientSecret(providedSecret, fixture)
      : providedSecret === fixture.clientSecret
    const validSecret = fixture.basicAuth
      ? !form.has('client_secret') && request.headers.authorization === `Basic ${basic}`
      : validFormSecret && !request.headers.authorization
    const validVerifier = fixture.withoutPKCE ? verifier === null : !!verifier
    const grantType = fixture.implicitGrantType ? null : 'authorization_code'
    const callback = appOrigin + (name === 'apple' ? appleCallback : callbackPath)
    if (
      !validVerifier ||
      form.get('client_id') !== fixture.clientId ||
      !validSecret ||
      form.get('grant_type') !== grantType ||
      form.get('redirect_uri') !== callback
    )
      return respond(response, 400, { error: 'invalid_grant' })
    const authorizationCode = fixture.withoutPKCE ? name : challengeFor(verifier)
    const code = form.get('code')
    if (code === `go-${authorizationCode}`) {
      const reply = { access_token: fixture.accessToken }
      if (fixture.appleIdentityPrivateKey) reply.id_token = signedAppleIdentity(fixture)
      return respond(response, 200, reply)
    }
    if (fixture.collisionToken && code === `go-collision-${authorizationCode}`) {
      return respond(response, 200, { access_token: fixture.collisionToken })
    }
    return respond(response, 400, { error: 'invalid_grant' })
  }
  const authorization = request.headers.authorization
  if (request.method !== 'GET') return respond(response, 405, {})
  if (operation === 'keys' && fixture.appleIdentityJwk) {
    return respond(response, 200, { keys: [fixture.appleIdentityJwk] })
  }
  if (
    operation === 'user' &&
    fixture.collisionToken &&
    authorization === `Bearer ${fixture.collisionToken}`
  ) {
    return respond(response, 200, fixture.collisionProfile)
  }
  if (authorization !== `Bearer ${fixture.accessToken}`) return respond(response, 401, {})
  if (operation === 'user') return respond(response, 200, fixture.profile)
  if (name === 'github' && operation === 'emails') {
    return respond(response, 200, [
      { email: 'go-unverified@example.test', primary: true, verified: false },
      { email: fixture.email, primary: true, verified: true },
    ])
  }
  return respond(response, 404, {})
}

/** Provide OAuth vendors on an isolated loopback port using fresh synthetic credentials. */
export async function oauthFixture(appOrigin) {
  const fixtures = Object.fromEntries(
    Object.entries(providers).map(([name, provider]) => [
      name,
      {
        ...provider,
        clientId: fixtureValue(),
        clientSecret: fixtureValue(),
        accessToken: fixtureValue(),
        collisionToken: provider.collisionProfile ? fixtureValue() : undefined,
      },
    ]),
  )
  const appleClient = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  const appleIdentity = generateKeyPairSync('rsa', { modulusLength: 2048 })
  Object.assign(fixtures.apple, {
    clientSecret: '',
    appleClientKey: appleClient.publicKey,
    appleIdentityPrivateKey: appleIdentity.privateKey,
    appleIdentityJwk: {
      ...appleIdentity.publicKey.export({ format: 'jwk' }),
      kid: appleIdentityKeyId,
      alg: 'RS256',
      use: 'sig',
    },
  })
  const server = createServer((request, response) => {
    void answer(request, response, fixtures, appOrigin).catch((_error) => {
      // Protocol parse errors are deliberately returned without request details or credentials.
      if (response.headersSent) response.destroy()
      else respond(response, 500, {})
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string', 'Allocate an OAuth fixture port.')
  const stub = `http://127.0.0.1:${address.port}`
  const env = {
    APP_ORIGIN: appOrigin,
    OAUTH_APPLE_JWKS_URL: `${stub}/apple/keys`,
    OAUTH_APPLE_TEAM_ID: appleTeamId,
    OAUTH_APPLE_KEY_ID: appleClientKeyId,
    OAUTH_APPLE_PRIVATE_KEY: appleClient.privateKey.export({ type: 'pkcs8', format: 'pem' }),
    OAUTH_GITHUB_EMAILS_URL: `${stub}/github/emails`,
    OAUTH_MICROSOFT_TENANT_ID: 'go-fixture',
  }
  for (const [name, fixture] of Object.entries(fixtures)) {
    const prefix = envPrefix(name)
    env[`${prefix}_CLIENT_ID`] = fixture.clientId
    env[`${prefix}_CLIENT_SECRET`] = fixture.clientSecret
    env[`${prefix}_AUTHORIZE_URL`] = `${stub}/${name}/authorize`
    env[`${prefix}_TOKEN_URL`] = `${stub}/${name}/token`
    env[`${prefix}_USER_URL`] = `${stub}/${name}/user`
  }
  return {
    env,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
}

async function authorize(request, name, provider, env) {
  const params = new URLSearchParams({ redirect_to: callbackPath })
  const start = await request(`/users/oauth/${name}?${params}`)
  assert.equal(start.status, 302, 'The configured OAuth provider can start authorization.')
  const location = new URL(start.headers.get('location') ?? '')
  const expected = new URL(env[`${envPrefix(name)}_AUTHORIZE_URL`])
  assert.ok(
    location.origin === expected.origin && location.pathname === expected.pathname,
    'Authorization targets the configured provider stub.',
  )
  const state = location.searchParams.get('state')
  const challenge = location.searchParams.get('code_challenge')
  const cookies = new Map(
    start.headers.getSetCookie().map((line) => [line.slice(0, line.indexOf('=')), line]),
  )
  for (const name of ['oauth_state', 'oauth_verifier', 'oauth_redirect']) {
    assert.ok(/; HttpOnly/i.test(cookies.get(name) ?? ''), 'OAuth cookies are HTTP-only.')
  }
  const verifier = cookies.get('oauth_verifier')?.split(';', 1)[0].slice('oauth_verifier='.length)
  const challengeMethod = location.searchParams.get('code_challenge_method')
  const validChallenge = provider.withoutPKCE
    ? challenge === null && challengeMethod === null
    : verifier && challenge === challengeFor(verifier) && challengeMethod === 'S256'
  assert.ok(
    state?.length === 64 &&
      cookies.get('oauth_state')?.split(';', 1)[0] === `oauth_state=${state}` &&
      verifier &&
      validChallenge &&
      location.searchParams.get('scope') === provider.scope &&
      location.searchParams.get('response_mode') === (provider.responseMode ?? null) &&
      location.searchParams.get('redirect_uri') ===
        env.APP_ORIGIN + (name === 'apple' ? appleCallback : callbackPath) &&
      location.searchParams.get('client_id') === env[`${envPrefix(name)}_CLIENT_ID`] &&
      !location.searchParams.has('client_secret'),
    'OAuth authorizes using correlated state, the provider PKCE contract and the application origin.',
  )
  const cookiesHeader = [...cookies.values()].map((line) => line.split(';', 1)[0]).join('; ')
  const authorizationCode = provider.withoutPKCE ? name : challenge
  return {
    state,
    authorizationCode,
    cookiesHeader,
    exchange: (prefix = 'go-') =>
      request('/users/log-in/oauth', {
        method: 'POST',
        headers: { cookie: cookiesHeader },
        body: { server: name, state, code: prefix + authorizationCode },
      }),
  }
}

async function verifyAppleCallback(request, responseJSON, env, callback) {
  const { state, authorizationCode, cookiesHeader } = callback
  const send = (cookie) =>
    fetch(env.APP_ORIGIN + appleCallback, {
      method: 'POST',
      redirect: 'manual',
      ...(cookie ? { headers: { cookie } } : {}),
      body: new URLSearchParams({
        code: `go-${authorizationCode}`,
        state,
        ...(cookie ? { continue: '1' } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    })
  const continuation = await send()
  assert.ok(
    continuation.status === 200 && continuation.headers.get('content-type')?.includes('text/html'),
    'A cookie-free Apple POST returns a first-party continuation.',
  )
  await continuation.body?.cancel()
  const result = await send(cookiesHeader)
  assert.ok(
    result.status === 303 &&
      result.headers.get('location') === env.APP_ORIGIN + callbackPath &&
      !result.headers.has('authorization'),
    'The Apple callback redirects after binding the signed identity.',
  )
  const session = result.headers
    .getSetCookie()
    .map((line) => line.split(';', 1)[0])
    .filter((cookie) => /^(token|sessionId)=/.test(cookie))
    .join('; ')
  assert.ok(session, 'The Apple form callback issued the first-party session cookies.')
  const profile = await request('/users/me', { headers: { cookie: session } })
  const { user } = await responseJSON(profile, 'Apple OAuth profile')
  assert.ok(
    profile.status === 200 && user?.email === providers.apple.email && user.emailVerified,
    'The browser session belongs to the signed Apple identity.',
  )
  assert.equal(
    (await send(cookiesHeader)).status,
    403,
    'The Apple callback state can only be used once.',
  )
}

/** Verify the public HTTP OAuth flow and the session from each configured provider. */
export async function verifyOAuth(request, responseJSON, env) {
  for (const [name, provider] of Object.entries(providers)) {
    const callback = await authorize(request, name, provider, env)
    if (name === 'apple') {
      await verifyAppleCallback(request, responseJSON, env, callback)
      continue
    }
    const exchange = await callback.exchange()
    assert.equal(exchange.status, 200, 'A successful OAuth exchange creates a session.')
    const { props, accessToken } = await responseJSON(exchange, 'OAuth login')
    assert.ok(
      props?.email === provider.email &&
        props.emailVerified === provider.emailVerified &&
        accessToken,
      'OAuth preserves the mailbox and its verification status.',
    )
    const profile = await request('/users/me', {
      headers: { authorization: `Bearer ${accessToken}` },
    })
    assert.equal(profile.status, 200, 'The OAuth bearer authenticates the new session.')
    const { user } = await responseJSON(profile, 'OAuth profile')
    assert.ok(
      user.email === provider.email && user.emailVerified === provider.emailVerified,
      'The issued session belongs to the provider account.',
    )
    assert.equal((await callback.exchange()).status, 403, 'An OAuth state can only be used once.')

    if (provider.collisionProfile) {
      const freshCallback = await authorize(request, name, provider, env)
      const collision = await freshCallback.exchange('go-collision-')
      assert.equal(collision.status, 409, 'An unverified provider email cannot claim an account.')
      const result = await responseJSON(collision, 'OAuth email collision')
      assert.ok(
        result.errorKey === 'user.error.oauthEmailCollision' && !result.accessToken,
        'The collision reports a localized error and issues no session.',
      )
    }
  }
}
