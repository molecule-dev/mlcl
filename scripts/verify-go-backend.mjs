#!/usr/bin/env node
/** Verify Go scaffolds with the published Molecule auth client and isolated databases. */
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { execa } from 'execa'
import semver from 'semver'

import { createPool } from '@molecule/api-database-postgresql'
import { createJWTAuthClient } from '@molecule/app-auth'

import { verifyAIConversationAccess } from './verify-go-ai-conversation.mjs'
import { verifyAIModelCatalogAccess } from './verify-go-ai-models.mjs'
import { verifyBillingAccess } from './verify-go-billing.mjs'
import { verifyBookingAccess } from './verify-go-booking.mjs'
import {
  identifyGoBrowserRuntime,
  readGoBrowserReceipt,
  runGeneratedGoBrowser,
  writeGoBrowserReceipts,
} from './verify-go-browser.mjs'
import { verifyCommerceAccess } from './verify-go-commerce.mjs'
import { verifyDiscussionAccess } from './verify-go-discussion.mjs'
import { verifyEventTypeAccess } from './verify-go-event-type.mjs'
import { verifyFirmwareAccess, verifyShareAccess } from './verify-go-firmware-share.mjs'
import { verifyGradeAccess } from './verify-go-grade.mjs'
import { verifyInteractionAccess } from './verify-go-interactions.mjs'
import { verifyInventoryAccess } from './verify-go-inventory.mjs'
import { verifyInvoiceAccess } from './verify-go-invoice.mjs'
import { verifyJournalAccess } from './verify-go-journal.mjs'
import { verifyMedicationAccess, verifyTemplateAccess } from './verify-go-medication-template.mjs'
import { verifyMeetingAccess } from './verify-go-meeting.mjs'
import {
  oauthCredentialNames,
  oauthFixture,
  oauthPackageNames,
  verifyOAuth,
} from './verify-go-oauth.mjs'
import { verifyOrderAccess } from './verify-go-order.mjs'
import { verifyProjectAccess, verifyTaskAccess } from './verify-go-project.mjs'
import { verifyPropertyAccess, verifyRoomTypeAccess } from './verify-go-property-catalog.mjs'
import { verifyPublishingAccess } from './verify-go-publishing.mjs'
import { verifyReadingsAccess } from './verify-go-readings.mjs'
import { verifyReputationAccess } from './verify-go-reputation.mjs'
import { verifyReviewAccess } from './verify-go-review.mjs'
import { verifyStreakAccess } from './verify-go-streak.mjs'
import { verifyWorkspaceAccess } from './verify-go-workspace.mjs'

const cli = fileURLToPath(new URL('../bin/run.js', import.meta.url))
const script = fileURLToPath(import.meta.url)
const browserOrigin = 'https://go-app.example.test'
const sqlite = '@molecule/api-database-sqlite'
const postgresql = '@molecule/api-database-postgresql'
const bcrypt = '@molecule/api-password-bcrypt'
const scrypt = '@molecule/api-password-scrypt'
const user = '@molecule/api-resource-user'
const device = '@molecule/api-resource-device'
const apiKey = '@molecule/api-resource-api-key'
const featureFlags = '@molecule/api-feature-flags'
const featureFlagsDatabase = '@molecule/api-feature-flags-database'
const notificationCenter = '@molecule/api-notification-center'
const notificationDatabase = '@molecule/api-notification-center-database'
const rateLimit = '@molecule/api-rate-limit'
const memoryLimiter = '@molecule/api-rate-limit-memory'
const redisLimiter = '@molecule/api-rate-limit-redis'
const settings = '@molecule/app-settings-panel-react'
const payments = '@molecule/api-payments'
const permissions = '@molecule/api-permissions'
const customPermissions = '@molecule/api-permissions-custom'
const casbinPermissions = '@molecule/api-permissions-casbin'
const cart = '@molecule/api-resource-cart'
const product = '@molecule/api-resource-product'
const tag = '@molecule/api-resource-tag'
const canvas = '@molecule/api-canvas-render'
const optionalResources = {
  '@molecule/api-notifications-preferences': 'ResourceNotificationPreferences',
  '@molecule/api-reputation': 'ResourceReputation',
  '@molecule/api-resource-activity-feed': 'ResourceActivityFeed',
  '@molecule/api-resource-address': 'ResourceAddress',
  '@molecule/api-resource-ai-conversation': 'ResourceAIConversation',
  '@molecule/api-resource-ai-models': 'ResourceAIModels',
  '@molecule/api-resource-article': 'ResourceArticle',
  '@molecule/api-resource-booking': 'ResourceBooking',
  '@molecule/api-resource-bookmark': 'ResourceBookmark',
  [cart]: 'ResourceCart',
  '@molecule/api-resource-comment': 'ResourceComment',
  '@molecule/api-resource-course': 'ResourceCourse',
  '@molecule/api-resource-event-type': 'ResourceEventType',
  '@molecule/api-resource-feature-flag': 'ResourceFeatureFlag',
  '@molecule/api-resource-firmware': 'ResourceFirmware',
  '@molecule/api-resource-follow': 'ResourceFollow',
  '@molecule/api-resource-forum-thread': 'ResourceForumThread',
  '@molecule/api-resource-grade': 'ResourceGrade',
  '@molecule/api-resource-inventory': 'ResourceInventory',
  '@molecule/api-resource-invoice': 'ResourceInvoice',
  '@molecule/api-resource-journal-entry': 'ResourceJournalEntry',
  '@molecule/api-resource-medication': 'ResourceMedication',
  '@molecule/api-resource-meeting': 'ResourceMeeting',
  '@molecule/api-resource-message': 'ResourceMessage',
  '@molecule/api-resource-notification': 'ResourceNotification',
  '@molecule/api-resource-order': 'ResourceOrder',
  '@molecule/api-resource-payment': 'ResourcePayment',
  '@molecule/api-resource-payment-method': 'ResourcePaymentMethod',
  '@molecule/api-resource-project': 'ResourceProject',
  '@molecule/api-resource-property': 'ResourceProperty',
  '@molecule/api-resource-reaction': 'ResourceReaction',
  '@molecule/api-resource-readings': 'ResourceReadings',
  '@molecule/api-resource-review': 'ResourceReview',
  '@molecule/api-resource-room-type': 'ResourceRoomType',
  '@molecule/api-resource-share': 'ResourceShare',
  '@molecule/api-resource-status-page': 'ResourceStatusPage',
  '@molecule/api-resource-subscriber': 'ResourceSubscriber',
  '@molecule/api-resource-task': 'ResourceTask',
  [tag]: 'ResourceTag',
  '@molecule/api-resource-template': 'ResourceTemplate',
  '@molecule/api-resource-thread': 'ResourceThread',
  '@molecule/api-resource-version-history': 'ResourceVersionHistory',
  '@molecule/api-resource-wiki-page': 'ResourceWikiPage',
  '@molecule/api-resource-workspace': 'ResourceWorkspace',
  '@molecule/api-streak': 'ResourceStreak',
  '@molecule/api-trash': 'ResourceTrash',
}
const twoFactor = '@molecule/api-two-factor-otplib'
const checkSteps = ['typecheck', 'lint', 'build', 'unit']
const runtimeModule = 'github.com/molecule-dev/molecule/go'
const initialRuntimeVersion = 'v0.0.0-20261207073804-85aa6a8d44d0'
const legacyRuntimeVersion = 'v0.0.0-20261207091528-b880ff116de3'

const shellWord = (text) => `'${text.replaceAll("'", "'\\''")}'`

async function reservePort() {
  const listener = createServer()
  await new Promise((resolve, reject) => {
    listener.once('error', reject)
    listener.listen(0, '127.0.0.1', resolve)
  })
  const address = listener.address()
  assert.ok(address && typeof address !== 'string', 'Allocate a loopback port.')
  return {
    port: address.port,
    close: () =>
      new Promise((resolve, reject) =>
        listener.close((error) => (error ? reject(error) : resolve())),
      ),
  }
}

function account(passwordBytes = 24) {
  const username = `go-${randomBytes(8).toString('hex')}`
  return {
    username,
    email: `${username}@example.test`,
    password: randomBytes(passwordBytes).toString('hex'),
  }
}

async function responseJSON(response, description) {
  try {
    return await response.json()
  } catch (error) {
    // Error bodies may contain credentials. Report the assertion without the response text.
    throw new Error(`${description} did not return valid JSON.`, { cause: error })
  }
}

async function clientCall(description, callback) {
  try {
    return await callback()
  } catch (error) {
    // The client exception can include a server response. Preserve only the HTTP status.
    const status = Number.isInteger(error?.status) ? ` (HTTP ${error.status})` : ''
    throw new Error(`The published auth client could not ${description}${status}.`, {
      cause: error,
    })
  }
}

function bearer(token) {
  assert.ok(typeof token === 'string' && token.length > 0, 'Expected a session bearer credential.')
  return { authorization: `Bearer ${token}` }
}

async function verifyAPIKeys(request, primaryAuth, secondaryAuth, label) {
  const endpoint = '/api-keys'
  assert.equal((await request(endpoint)).status, 401, 'API keys require authentication.')
  const created = await request(endpoint, {
    method: 'POST',
    headers: primaryAuth,
    body: { name: label, scopes: ['read'] },
  })
  assert.equal(created.status, 201, 'Create an API key.')
  const { key, token } = await responseJSON(created, 'API key creation')
  assert.ok(key?.id && key.name === label, 'Creation returned the owned key metadata.')
  assert.ok(typeof token === 'string' && token.length > 0, 'Creation returned the key once.')
  const listing = await responseJSON(await request(endpoint, { headers: primaryAuth }), 'Key list')
  assert.ok(listing.total === 1 && listing.items[0]?.id === key.id, 'Owner can list the key.')
  assert.ok(
    !JSON.stringify(listing).includes(token),
    'Listing excludes the original key credential.',
  )
  const outside = await responseJSON(
    await request(endpoint, { headers: secondaryAuth }),
    'Other user key list',
  )
  assert.ok(outside.total === 0 && outside.items.length === 0, 'Keys are scoped to their owner.')
  const item = `${endpoint}/${encodeURIComponent(key.id)}`
  assert.equal((await request(item, { method: 'DELETE', headers: secondaryAuth })).status, 404)
  assert.equal((await request(item, { method: 'DELETE', headers: primaryAuth })).status, 204)
  const after = await responseJSON(
    await request(endpoint, { headers: primaryAuth }),
    'Revoked key list',
  )
  assert.ok(after.total === 0 && after.items.length === 0, 'The revoked key is absent.')
}

async function verifyBookmarks(request, primaryAuth, secondaryAuth, userId, label) {
  const endpoint = '/bookmarks'
  assert.equal((await request(endpoint)).status, 401, 'Bookmarks require authentication.')
  const body = { resourceType: 'article', resourceId: label, folder: `${label}-folder` }
  const created = await request(endpoint, { method: 'POST', headers: primaryAuth, body })
  assert.equal(created.status, 201, 'The owner can create a bookmark.')
  const item = await responseJSON(created, 'Bookmark creation')
  assert.ok(
    item.id && item.userId === userId && item.resourceId === body.resourceId,
    'Creation returns the bookmark owned by the authenticated user.',
  )

  const list = async (headers) => {
    const response = await request(endpoint, { headers })
    assert.equal(response.status, 200, 'List the caller’s bookmarks.')
    return responseJSON(response, 'Bookmark list')
  }
  const owned = await list(primaryAuth)
  assert.ok(owned.total === 1 && owned.data?.[0]?.id === item.id, 'Owner can list the bookmark.')
  const outside = await list(secondaryAuth)
  assert.ok(outside.total === 0 && outside.data?.length === 0, 'Other users cannot list it.')

  const resource = `/${body.resourceType}/${encodeURIComponent(body.resourceId)}`
  const check = async (headers) => {
    const response = await request(`${endpoint}/check${resource}`, { headers })
    assert.equal(response.status, 200, 'Check the caller’s bookmark for the resource.')
    return responseJSON(response, 'Bookmark check')
  }
  const remove = (headers) => request(endpoint + resource, { method: 'DELETE', headers })
  assert.ok((await check(secondaryAuth)).bookmarked === false, 'Other users cannot see it.')
  assert.equal(
    (await remove(secondaryAuth)).status,
    204,
    'Removal is idempotent on an absent bookmark.',
  )
  assert.ok((await check(primaryAuth)).bookmarked === true, 'Other users cannot remove it.')
  assert.equal((await remove(primaryAuth)).status, 204, 'The owner can remove it.')
  assert.ok((await check(primaryAuth)).bookmarked === false, 'Owner removal persists.')
}

async function readResource(request, path, headers, label) {
  const response = await request(path, { headers })
  assert.equal(response.status, 200, label)
  return responseJSON(response, label)
}

async function verifyAddresses(request, primaryAuth, secondaryAuth, userId, label) {
  const endpoint = '/addresses'
  assert.equal((await request(endpoint)).status, 401, 'Addresses require authentication.')
  const created = await request(endpoint, {
    method: 'POST',
    headers: primaryAuth,
    body: {
      label,
      recipientName: 'Go fixture',
      line1: '1 Example Road',
      city: 'Test City',
      postalCode: '12345',
      countryIso: 'us',
    },
  })
  assert.equal(created.status, 201, 'The owner can create an address.')
  const item = await responseJSON(created, 'Address creation')
  assert.ok(
    item.id && item.userId === userId && item.countryIso === 'US',
    'Address owner and country are normalized.',
  )
  const listing = await readResource(request, endpoint, primaryAuth, 'Owner address list')
  assert.ok(
    listing.data?.length === 1 && listing.data[0].id === item.id,
    'Owner can list the address.',
  )
  const outside = await readResource(request, endpoint, secondaryAuth, 'Other user address list')
  assert.ok(outside.data?.length === 0, 'Another user cannot list a private address.')

  const path = `${endpoint}/${encodeURIComponent(item.id)}`
  const kind = { kind: 'shipping' }
  const updatedLabel = `${label}-updated`
  for (const [method, suffix, body] of [
    ['GET', ''],
    ['PATCH', '', { label: 'go-cross-account' }],
    ['POST', '/default', kind],
    ['DELETE', ''],
  ]) {
    const denied = await request(path + suffix, { method, headers: secondaryAuth, body })
    assert.equal(denied.status, 404, 'Another user cannot act on a private address.')
    assert.ok(
      (await responseJSON(denied, 'Foreign address response')).errorKey ===
        'address.error.notFound',
      'Foreign addresses are indistinguishable from missing addresses.',
    )
  }
  const changed = await request(path, {
    method: 'PATCH',
    headers: primaryAuth,
    body: { label: updatedLabel },
  })
  assert.equal(changed.status, 200, 'The owner can update the address.')
  assert.ok((await responseJSON(changed, 'Address update')).label === updatedLabel)
  const setDefault = await request(`${path}/default`, {
    method: 'POST',
    headers: primaryAuth,
    body: kind,
  })
  assert.equal(setDefault.status, 204, 'The owner can set the default shipping address.')
  const saved = await readResource(request, path, primaryAuth, 'Owner address read')
  assert.ok(
    saved.isDefaultShipping === true && saved.label === updatedLabel,
    'Address edits and the shipping default persisted.',
  )
  assert.equal((await request(path, { method: 'DELETE', headers: primaryAuth })).status, 204)
  assert.equal(
    (await request(path, { headers: primaryAuth })).status,
    404,
    'Owner removal persists.',
  )
}

async function verifyFollows(request, primaryAuth, secondaryAuth, userId, label) {
  const target = `/project/${encodeURIComponent(label)}`
  const path = `/follow${target}`
  const checkPath = `/follow/check${target}`
  const publicPath = `${target}/followers`
  for (const [method, route] of [
    ['GET', '/following'],
    ['GET', checkPath],
    ['POST', path],
    ['DELETE', path],
  ]) {
    assert.equal(
      (await request(route, { method })).status,
      401,
      'Follow mutations and viewer state require authentication.',
    )
  }
  const created = await request(path, { method: 'POST', headers: primaryAuth })
  assert.equal(created.status, 201, 'An authenticated user can follow a target.')
  const item = await responseJSON(created, 'Follow creation')
  assert.ok(
    item.id &&
      item.followerId === userId &&
      item.targetType === 'project' &&
      item.targetId === label,
    'Creation records the caller and target.',
  )

  const publicList = await readResource(request, publicPath, {}, 'Public follower list')
  assert.ok(
    publicList.total === 1 && publicList.data?.[0]?.id === item.id,
    'Anyone can list followers for a target.',
  )
  const owned = await readResource(request, '/following', primaryAuth, 'Owner following list')
  assert.ok(owned.total === 1 && owned.data?.[0]?.id === item.id)
  const outside = await readResource(
    request,
    '/following',
    secondaryAuth,
    'Other user following list',
  )
  assert.ok(
    outside.total === 0 && outside.data?.length === 0,
    'Following lists are scoped to the viewer.',
  )

  const foreignCheck = await readResource(
    request,
    checkPath,
    secondaryAuth,
    'Other user follow check',
  )
  assert.ok(foreignCheck.following === false, 'Follow check reports only the caller’s state.')
  assert.equal((await request(path, { method: 'DELETE', headers: secondaryAuth })).status, 204)
  const ownerCheck = await readResource(request, checkPath, primaryAuth, 'Owner follow check')
  assert.ok(
    ownerCheck.following === true,
    'An unrelated unfollow cannot remove the owner’s follow.',
  )
  assert.equal((await request(path, { method: 'DELETE', headers: primaryAuth })).status, 204)
  const removed = await readResource(request, checkPath, primaryAuth, 'Unfollow check')
  assert.ok(removed.following === false, 'Owner unfollow clears the relationship.')
}

async function verifyFeatureFlags(request, primaryAuth, secondaryAuth, userId, label) {
  const endpoint = '/flags'
  assert.equal((await request(endpoint)).status, 401, 'Feature flags require authentication.')
  const created = await request(endpoint, {
    method: 'POST',
    headers: primaryAuth,
    body: { key: label, name: 'Go scaffold flag' },
  })
  assert.equal(created.status, 201, 'The owner can create a feature flag.')
  const flag = await responseJSON(created, 'Feature flag creation')
  assert.ok(
    flag.id && flag.user_id === userId && flag.state === 'off' && flag.default_value === false,
    'Flag creation preserves ownership and safe defaults.',
  )

  const path = `${endpoint}/${encodeURIComponent(flag.id)}`
  assert.equal((await request(path, { headers: secondaryAuth })).status, 404)
  assert.equal((await request(path, { method: 'DELETE', headers: secondaryAuth })).status, 404)
  const outside = await readResource(request, endpoint, secondaryAuth, 'Other user feature flags')
  assert.ok(
    outside.total === 0 && outside.data?.length === 0,
    'Another user cannot list a private flag.',
  )
  const updated = await request(path, {
    method: 'PUT',
    headers: primaryAuth,
    body: { state: 'on', is_enabled: true, default_value: { plan: 'go-test' } },
  })
  assert.equal(updated.status, 200, 'The owner can update a feature flag.')
  const active = await responseJSON(updated, 'Feature flag update')
  assert.ok(
    active.id === flag.id && active.is_enabled === true && active.default_value?.plan === 'go-test',
    'Flag updates retain the JSON default and identity.',
  )
  const rule = await request(`${path}/rules`, {
    method: 'POST',
    headers: primaryAuth,
    body: { attribute: 'plan', operator: 'eq', value: 'go-test', serve_value: true },
  })
  assert.equal(rule.status, 201, 'The owner can create a targeting rule.')
  const rules = await readResource(request, `${path}/rules`, primaryAuth, 'Owner targeting rules')
  assert.ok(
    rules.length === 1 && rules[0].serve_value === true,
    'Targeting rule JSON is preserved.',
  )
  assert.equal((await request(path, { method: 'DELETE', headers: primaryAuth })).status, 204)
  assert.equal((await request(`${path}/rules`, { headers: primaryAuth })).status, 404)
}

async function verifyNotificationPreferences(request, primaryAuth, secondaryAuth) {
  const inbox = '/notifications'
  const preferences = '/me/notification-preferences'
  const event = 'go-scaffold-preferences'
  assert.equal((await request(inbox)).status, 401, 'Inbox access requires authentication.')
  assert.equal(
    (await request(preferences)).status,
    401,
    'Per-type preferences require authentication.',
  )
  const changedChannel = await request(`${inbox}/preferences`, {
    method: 'PUT',
    headers: primaryAuth,
    body: { push: false, channels: { [event]: false } },
  })
  assert.equal(changedChannel.status, 204, 'The owner can change inbox channel preferences.')
  const channel = await readResource(
    request,
    `${inbox}/preferences`,
    primaryAuth,
    'Inbox channel preferences',
  )
  assert.ok(
    channel.push === false && channel.channels?.[event] === false,
    'Channel preferences persist.',
  )
  const before = await readResource(request, preferences, primaryAuth, 'Per-type preferences')
  assert.ok(
    Object.keys(before.preferences).length === 0,
    'Inbox preferences are separate from per-type settings.',
  )
  const patch = await request(preferences, {
    method: 'PUT',
    headers: primaryAuth,
    body: { [event]: { email: false } },
  })
  assert.equal(patch.status, 200, 'The owner can update per-type preferences.')
  const item = (await responseJSON(patch, 'Per-type preference update')).preferences?.[event]
  assert.ok(
    item?.email === false && item.push === true,
    'An explicit preference preserves defaults for other channels.',
  )
  const outside = await readResource(
    request,
    preferences,
    secondaryAuth,
    'Other user per-type preferences',
  )
  assert.ok(
    Object.keys(outside.preferences).length === 0,
    'Per-type preferences are scoped to the caller.',
  )
}

async function verifyDefaultAccess(request, auth, label) {
  const parent = `/go-projects/${randomUUID()}`
  const tagInput = { name: label }
  const taxonomy = await request('/tags/')
  assert.equal(taxonomy.status, 200, 'The tag taxonomy is public.')
  assert.ok(Array.isArray(await responseJSON(taxonomy, 'Public taxonomy')), 'Tags form an array.')
  const postTag = { method: 'POST', body: tagInput }
  assert.equal(
    (await request('/tags', postTag)).status,
    401,
    'Tag administration requires a login.',
  )
  const denied = await request('/tags', { ...postTag, headers: auth })
  assert.equal(
    denied.status,
    403,
    'The selected permissions provider grants no default tag administration.',
  )
  assert.equal(
    (await responseJSON(denied, 'Denied taxonomy write')).errorKey,
    'tag.error.forbidden',
  )

  const association = await request(`${parent}/tags`, {
    method: 'POST',
    headers: auth,
    body: { tagId: randomUUID() },
  })
  assert.equal(association.status, 404, 'A parent without a tag resolver remains private.')
  assert.equal(
    (await responseJSON(association, 'Denied tag association')).errorKey,
    'tag.error.notFound',
  )

  assert.equal(
    (await request(`${parent}/versions`)).status,
    401,
    'Version history requires a login.',
  )
  const versions = await request(`${parent}/versions`, { headers: auth })
  assert.equal(versions.status, 404, 'A parent without a version resolver remains private.')
  assert.equal(
    (await responseJSON(versions, 'Denied version history')).errorKey,
    'versionHistory.error.notFound',
  )

  assert.equal((await request('/trash')).status, 401, 'Trash requires a login.')
  const count = await responseJSON(await request('/trash/count', { headers: auth }), 'Trash count')
  assert.equal(count.total, 0, 'A fresh account only sees its own trash.')
  const trash = await request(`${parent}/trash`, {
    method: 'POST',
    headers: auth,
    body: { snapshot: null },
  })
  assert.equal(trash.status, 404, 'A parent without a trash resolver cannot be snapshotted.')
  assert.equal(
    (await responseJSON(trash, 'Denied trash creation')).errorKey,
    'trash.error.notFound',
  )
}

async function verifyTwoFactor(request, credentials, userId, headers) {
  const otpDependency = createRequire(import.meta.resolve(twoFactor)).resolve('otplib')
  const { generate } = await import(pathToFileURL(otpDependency).href)
  const endpoint = `/users/${encodeURIComponent(userId)}/verify-two-factor`
  const setup = await request(endpoint, { method: 'POST', headers, body: { action: 'setup' } })
  assert.equal(setup.status, 200, 'Start TOTP enrollment.')
  const { secret, keyUrl, QRImageUrl } = await responseJSON(setup, 'TOTP enrollment')
  assert.ok(typeof secret === 'string' && secret.length > 0, 'TOTP enrollment returns a secret.')
  assert.ok(keyUrl?.startsWith('otpauth://totp/'), 'TOTP enrollment returns a provisioning URI.')
  assert.ok(QRImageUrl?.startsWith('data:image/'), 'TOTP enrollment returns a QR code.')
  const codeAt = async (epoch) => {
    try {
      return await generate({ secret, epoch })
    } catch (error) {
      throw new Error('The authenticator fixture could not read the TOTP secret.', { cause: error })
    }
  }
  // Use the previous accepted window for enrollment so the current window can verify login.
  const epoch = Math.floor(Date.now() / 30_000) * 30
  const enrollmentToken = await codeAt(epoch - 30)
  const enabled = await request(endpoint, {
    method: 'POST',
    headers,
    body: { action: 'enable', token: enrollmentToken },
  })
  assert.equal(enabled.status, 200, 'Confirm the TOTP enrollment.')
  assert.ok(
    (await responseJSON(enabled, 'TOTP enable')).twoFactorEnabled === true,
    'TOTP is enabled.',
  )
  assert.equal((await request('/users/logout', { method: 'POST', headers })).status, 200)

  const logIn = (twoFactorToken) =>
    request('/users/log-in', {
      method: 'POST',
      body: { email: credentials.email, password: credentials.password, twoFactorToken },
    })
  const challenge = await logIn()
  assert.equal(challenge.status, 206, 'Password-only login requires a TOTP code.')
  assert.ok(
    (await responseJSON(challenge, 'TOTP login challenge')).twoFactorRequired === true,
    'A login without the code returns the TOTP challenge.',
  )
  const replay = await logIn(enrollmentToken)
  assert.equal(replay.status, 403, 'An already consumed TOTP code cannot authenticate.')
  assert.ok(
    (await responseJSON(replay, 'TOTP replay rejection')).errorKey ===
      'user.error.invalidTwoFactorToken',
    'The replay supplies the invalid-code error key.',
  )
  const currentToken = await codeAt(Math.floor(Date.now() / 30_000) * 30)
  assert.equal((await logIn(currentToken)).status, 200, 'A fresh TOTP code completes login.')
}

async function verifyCookies(request, credentials) {
  const response = await request('/users/log-in', { method: 'POST', body: credentials })
  assert.equal(response.status, 200, 'A browser login succeeds.')
  const pairs = response.headers.getSetCookie().map((line) => line.split(';'))
  for (const name of ['token', 'sessionId', 'mol_auth']) {
    const pair = pairs.find(([value]) => value.startsWith(`${name}=`))
    assert.ok(pair, `Login sets the ${name} cookie.`)
    const attributes = pair.slice(1).map((part) => part.trim().toLowerCase())
    assert.ok(
      attributes.includes('path=/') && attributes.includes('samesite=lax'),
      `${name} is scoped to the app.`,
    )
    assert.equal(attributes.includes('httponly'), name !== 'mol_auth', `${name} HttpOnly policy.`)
    assert.ok(!attributes.some((value) => value.startsWith('domain=')), `${name} is host-only.`)
  }
  const headers = { cookie: pairs.map(([value]) => value).join('; ') }
  const restored = await request('/users/me', { headers })
  assert.equal(restored.status, 200, 'Cookie-only sessions can restore the user.')
  const restoredUser = await responseJSON(restored, 'Cookie session restore')
  assert.ok(
    restoredUser.user.email === credentials.email,
    'Cookie restore returns the signed-in user.',
  )
  assert.ok(!('accessToken' in restoredUser), 'Cookie-only restore keeps the token HttpOnly.')
  const logout = await request('/users/logout', {
    method: 'POST',
    headers: { ...headers, origin: browserOrigin },
  })
  assert.equal(logout.status, 200, 'Cookie-only sessions can sign out from the allowed origin.')
  const clearingCookies = logout.headers.getSetCookie()
  for (const name of ['token', 'sessionId', 'mol_auth']) {
    assert.ok(
      clearingCookies.some((line) => line.startsWith(`${name}=;`)),
      `Logout clears ${name}.`,
    )
  }
  assert.equal((await request('/users/me', { headers })).status, 401, 'The old cookie is revoked.')
}

function localAPI(baseURL) {
  const base = new URL(baseURL)
  if (
    base.protocol !== 'http:' ||
    base.hostname !== '127.0.0.1' ||
    base.pathname !== '/api' ||
    base.search ||
    base.hash ||
    base.username ||
    base.password
  )
    throw new Error('The Go client fixture requires a local HTTP /api endpoint.')

  return base
}

async function exerciseClient(baseURL, fullStack) {
  const base = localAPI(baseURL)
  const manifestResult = await execa('go', ['mod', 'edit', '-json'], {
    cwd: fullStack ? join(process.cwd(), 'api') : process.cwd(),
    env: { GOWORK: 'off' },
    reject: false,
  })
  assertCLI(manifestResult, 'Read the running Go fixture module')
  const manifest = cliReport(manifestResult, 'Running Go fixture module')
  const runtimePin = manifest.Require?.find((entry) => entry.Path === runtimeModule)?.Version
  const replacement =
    manifest.Replace?.find(
      (entry) => entry.Old.Path === runtimeModule && entry.Old.Version === runtimePin,
    ) ?? manifest.Replace?.find((entry) => entry.Old.Path === runtimeModule && !entry.Old.Version)
  // Local development overrides are checked against the runtime contract declared by the scaffold.
  const runtimeVersion = replacement?.New.Version || runtimePin
  assert.ok(runtimeVersion, 'The running client fixture uses a versioned Go runtime.')
  // Vite handles preflight before proxying. Probe Go CORS on the matching API port and keep the
  // actual auth client and resource requests on the frontend's same-origin /api proxy.
  const corsURL = fullStack ? localAPI(`http://127.0.0.1:${process.env.PORT}/api`).href : baseURL
  const request = (path, { method = 'GET', headers = {}, body } = {}) =>
    fetch(`${baseURL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
  const readyURL = `${base.origin}/health/ready`
  let ready
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      ready = await fetch(readyURL, { signal: AbortSignal.timeout(1_000) })
      if (ready.ok) break
      await ready.body?.cancel()
    } catch (_error) {
      // Vite starts before the backend finishes booting and can refuse early probes.
    }
    await delay(250)
  }
  assert.ok(ready?.ok, 'The generated project responds to the readiness probe.')
  assert.ok((await responseJSON(ready, 'Readiness')).status === 'ok', 'Readiness reports ok.')
  if (fullStack) {
    const home = await fetch(base.origin, { signal: AbortSignal.timeout(5_000) })
    assert.equal(home.status, 200)
    assert.ok(
      /<div id="root">/.test(await home.text()),
      'The generated React app serves its entry page.',
    )
  }
  const preflight = (origin) =>
    fetch(`${corsURL}/users`, {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization,content-type',
      },
      signal: AbortSignal.timeout(10_000),
    })
  const allowed = await preflight(browserOrigin)
  assert.equal(allowed.status, 204, 'The browser can preflight an auth request.')
  assert.ok(
    allowed.headers.get('access-control-allow-origin') === browserOrigin,
    'CORS allows the configured origin.',
  )
  assert.ok(
    allowed.headers.get('access-control-allow-credentials') === 'true',
    'CORS allows credentials.',
  )
  const denied = await preflight('https://go-other.example.test')
  assert.ok(
    !denied.headers.has('access-control-allow-origin'),
    'CORS refuses an unconfigured origin.',
  )

  const config = {
    baseURL,
    loginEndpoint: '/users/log-in',
    registerEndpoint: '/users',
    profileEndpoint: ({ id }) => `/users/${encodeURIComponent(id)}`,
    currentUserEndpoint: '/users/me',
    logoutEndpoint: '/users/logout',
    sessionStorage: 'memory',
  }
  const client = createJWTAuthClient(config)
  const other = createJWTAuthClient(config)
  const outsider = createJWTAuthClient(config)
  const credentials = account(fullStack ? 48 : 24)
  try {
    const registered = await clientCall('register', () => client.register(credentials))
    assert.ok(registered.user.email === credentials.email, 'Registration returns the created user.')
    assert.ok(client.isAuthenticated(), 'The registered client is authenticated.')
    const old = bearer(client.getAccessToken())
    const updated = await clientCall('update the profile', () =>
      client.updateProfile({ name: 'Go compatibility test' }),
    )
    assert.ok(updated.name === 'Go compatibility test', 'Profile updates return the new name.')
    await clientCall('sign out', () => client.logout())
    assert.equal(
      (await request('/users/me', { headers: old })).status,
      401,
      'Sign-out revokes the bearer.',
    )
    assert.ok(!client.isAuthenticated(), 'The signed-out client clears its authenticated state.')
    const { email, password } = credentials
    const loggedIn = await clientCall('sign in', () => client.login({ email, password }))
    assert.ok(loggedIn.user.id === registered.user.id, 'Login returns the existing user.')
    const refreshed = await clientCall('refresh the session', () => client.refresh())
    assert.ok(refreshed.user.id === registered.user.id, 'The published client refreshes its user.')
    await verifyCookies(request, { email, password, deviceName: 'Go cookie verification' })

    const auth = bearer(client.getAccessToken())
    await verifyReputationAccess(request, responseJSON, auth, registered.user.id)
    const wiki = `/pages?space_id=${randomUUID()}`
    assert.equal((await request(wiki)).status, 401, 'Wiki pages require a session.')
    const missingSpace = await request(wiki, { headers: auth })
    assert.equal(missingSpace.status, 404, 'A wiki page request requires an existing space.')
    assert.ok(
      (await responseJSON(missingSpace, 'Missing wiki space')).error === 'Space not found',
      'A missing wiki space returns the expected public error.',
    )
    const devices = await request('/devices', { headers: auth })
    assert.equal(devices.status, 200, 'List the authenticated user’s devices.')
    const current = (await responseJSON(devices, 'Device list')).find(({ isCurrent }) => isCurrent)
    assert.ok(current?.id, 'The device list identifies the active device.')

    const secondAccount = account()
    const secondUser = await clientCall('register a separate owner', () =>
      other.register(secondAccount),
    )
    const secondAuth = bearer(other.getAccessToken())
    await verifyStreakAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
    )
    await verifyAPIKeys(request, auth, secondAuth, credentials.username)
    await verifyBookmarks(request, auth, secondAuth, registered.user.id, credentials.username)
    await verifyAddresses(request, auth, secondAuth, registered.user.id, credentials.username)
    await verifyFollows(request, auth, secondAuth, registered.user.id, credentials.username)
    await verifyFeatureFlags(request, auth, secondAuth, registered.user.id, credentials.username)
    await verifyNotificationPreferences(request, auth, secondAuth)
    await verifyDefaultAccess(request, auth, credentials.username)
    await verifyProjectAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      credentials.username,
      registered.user.id,
    )
    await verifyTaskAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyCommerceAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyInventoryAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyOrderAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyBillingAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      credentials.username,
      runtimeVersion,
    )
    await verifyInteractionAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyReviewAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyMeetingAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
    )
    await verifyEventTypeAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
    )
    await verifyBookingAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
    )
    await verifyRoomTypeAccess(request, responseJSON, auth, credentials.username)
    await verifyPropertyAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
    )
    await verifyJournalAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      secondUser.user.id,
      credentials.username,
    )
    await verifyGradeAccess(request, responseJSON, auth, registered.user.id, secondUser.user.id)
    await verifyReadingsAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
    )
    await verifyFirmwareAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      secondUser.user.id,
      credentials.username,
    )
    await verifyMedicationAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      secondUser.user.id,
      credentials.username,
    )
    await verifyShareAccess(request, responseJSON, auth, credentials.username)
    await verifyTemplateAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      secondUser.user.id,
      credentials.username,
    )
    await verifyInvoiceAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      secondUser.user.id,
      credentials.username,
    )
    await verifyAIConversationAccess(request, responseJSON, auth, secondAuth, credentials.username)
    await verifyAIModelCatalogAccess(request, responseJSON, auth)
    await clientCall('register an outsider', () => outsider.register(account()))
    const outsiderAuth = bearer(outsider.getAccessToken())
    await verifyDiscussionAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      outsiderAuth,
      secondUser.user.id,
      credentials.username,
      runtimeVersion,
    )
    await verifyWorkspaceAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      outsiderAuth,
      { id: secondUser.user.id, email: secondAccount.email },
      credentials.username,
    )
    await verifyPublishingAccess(
      request,
      responseJSON,
      auth,
      secondAuth,
      registered.user.id,
      credentials.username,
      runtimeVersion,
    )
    await verifyOAuth(request, responseJSON, process.env)
    await verifyTwoFactor(request, credentials, registered.user.id, auth)

    const secondDevices = await responseJSON(
      await request('/devices', { headers: secondAuth }),
      'Second user device list',
    )
    const active = secondDevices.find(({ isCurrent }) => isCurrent)
    assert.ok(active?.id, 'The second owner has an active device to revoke.')
    const revoked = await request(`/devices/${encodeURIComponent(active.id)}`, {
      method: 'DELETE',
      headers: secondAuth,
    })
    assert.equal(revoked.status, 200, 'Deleting a device revokes its session.')
    assert.equal((await request('/users/me', { headers: secondAuth })).status, 401)
  } finally {
    client.destroy()
    other.destroy()
    outsider.destroy()
  }
}

async function withPostgreSQL(base, exercise) {
  assert.ok(base, 'Set MOLECULE_TEST_POSTGRESQL_URL to a PostgreSQL role with CREATEDB.')
  const url = new URL(base)
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol), 'Use a PostgreSQL connection URL.')
  // Use the maintenance database for management. The scaffold's database will be created below.
  url.pathname = '/postgres'
  url.searchParams.delete('database')
  url.searchParams.delete('dbname')
  const pool = createPool({ connectionString: url.href, connectionTimeoutMillis: 10_000, max: 1 })
  const database = `go-${randomUUID()}`
  const query = async (statement, operation) => {
    try {
      await pool.query(statement)
    } catch (error) {
      // Driver output can contain credential fields. The runner reports only the message.
      throw new Error(`${operation} the isolated PostgreSQL database ${database} failed.`, {
        cause: error,
      })
    }
  }
  try {
    // A UUID-generated name contains only SQL identifier-safe characters.
    await query(`CREATE DATABASE "${database}"`, 'Creating')
    try {
      url.pathname = `/${database}`
      await exercise(url.href)
    } finally {
      await query(`DROP DATABASE "${database}" WITH (FORCE)`, 'Dropping')
    }
  } finally {
    await pool.end()
  }
}

function runCLI(args, cwd, env) {
  return execa(process.execPath, [cli, ...args], {
    cwd,
    env: { MOLECULE_TELEMETRY: '0', ...env },
    reject: false,
    timeout: 8 * 60_000,
  })
}

function assertCLI(result, label) {
  if (!result.failed) return
  // Match fixed diagnostic categories. Raw npm, Go and database output can contain credentials.
  const output = [result.stderr, result.stdout].filter((value) => typeof value === 'string')
  const matches = (pattern) => output.some((value) => pattern.test(value))
  const stages = [
    [/Go mod tidy failed\./, 'Go dependency resolution'],
    [/Go build .* failed\./, 'Go build'],
    [/Go mod edit failed\./, 'Go module update'],
  ]
  const failures = [
    [/no space left on device|ENOSPC/i, 'runner disk space exhausted'],
    [/out of memory|signal: killed|oom-kill/i, 'build process killed'],
    [
      /connection (?:reset|refused)|i\/o timeout|TLS handshake timeout|temporary failure in name resolution|unexpected EOF|502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout/i,
      'temporary network failure',
    ],
    [/checksum mismatch|missing go\.sum entry/i, 'Go module checksum failure'],
    [/cannot find module|module .* does not contain package/i, 'dependency missing'],
  ]
  const stage = stages.find(([pattern]) => matches(pattern))?.[1]
  const failure = result.timedOut
    ? 'command deadline expired'
    : failures.find(([pattern]) => matches(pattern))?.[1]
  const metadata = [`exit ${result.exitCode ?? 'unknown'}`, stage, failure].filter(Boolean)
  assert.fail(`${label} failed (${metadata.join(', ')}).`)
}

function cliReport(result, label) {
  try {
    return JSON.parse(result.stdout)
  } catch (error) {
    // CLI stdout can contain a config diagnostic. Report the format failure without its body.
    throw new Error(
      `${label} did not produce its JSON report (exit ${result.exitCode ?? 'unknown'}).`,
      { cause: error },
    )
  }
}

class ServePortUnavailableError extends Error {}

function assertServeCheck(result, label, port) {
  assertCLI(result, label)
  const report = cliReport(result, label)
  const serve = Array.isArray(report?.results)
    ? report.results.find((step) => step?.kind === 'serve')
    : undefined
  if (report?.ok === true && serve?.status === 'passed') return

  const status = ['passed', 'failed', 'timeout', 'skipped'].includes(serve?.status)
    ? serve.status
    : 'unknown status'
  const reason = Array.isArray(serve?.errors) ? serve.errors[0] : undefined
  const categories = [
    [/^Port \d+ is already in use\./, 'port unavailable'],
    [/^Could not check port /, 'port check failed'],
    [/^The service did not answer /, 'readiness timeout'],
    [/^The start script /, 'start script failed'],
    [/^The assertion /, 'client or browser assertion failed'],
    [/^The check budget expired\./, 'check deadline expired'],
    [/^Could not stop a serve process/, 'serve cleanup failed'],
  ]
  const category =
    typeof reason === 'string'
      ? categories.find(([pattern]) => pattern.test(reason))?.[1]
      : undefined
  const message = `${label} failed (${status}, ${category ?? 'unclassified reason'}).`
  if (
    report?.ok === false &&
    status === 'failed' &&
    serve.errors?.length === 1 &&
    reason === `Port ${port} is already in use.`
  ) {
    throw new ServePortUnavailableError(message)
  }
  throw new Error(message)
}

async function checkBuild(project, label, env) {
  const buildCheck = await runCLI(
    ['check', '--steps', checkSteps.join(','), '--json'],
    project,
    env,
  )
  const report = cliReport(buildCheck, `${label} check`)
  for (const step of checkSteps) {
    const matching = report.results?.filter(({ kind }) => kind === step)
    assert.ok(
      matching?.length && matching.every(({ status }) => status === 'passed'),
      `${label} ${step} did not pass.`,
    )
  }
  assertCLI(buildCheck, `${label} check`)
}

async function checkOAuthConfiguration(project, env) {
  for (const [changes, message] of [
    [{ APP_ORIGIN: '' }, 'configure APP_ORIGIN'],
    [{ APP_ORIGIN: 'http://go-other.example.test' }, 'OAuth origin must be an HTTPS origin'],
    [
      { OAUTH_GITHUB_CLIENT_SECRET: '' },
      'configure OAUTH_GITHUB_CLIENT_ID and OAUTH_GITHUB_CLIENT_SECRET',
    ],
    [
      { OAUTH_APPLE_CLIENT_SECRET: '', OAUTH_APPLE_PRIVATE_KEY: '' },
      'configure OAUTH_APPLE_CLIENT_SECRET or configure OAUTH_APPLE_TEAM_ID',
    ],
  ]) {
    const result = await runCLI(['check', '--steps', 'unit', '--json'], project, {
      ...env,
      ...changes,
      GOFLAGS: '-run=^TestHealthEndpoints$',
    })
    const report = cliReport(result, 'Unconfigured Go OAuth check')
    assert.ok(
      !report.ok &&
        report.results?.some(
          ({ status, errors }) =>
            status === 'failed' && errors.some((error) => error.includes(message)),
        ),
      'The Go scaffold rejects incomplete or untrusted OAuth configuration.',
    )
  }
}

async function reserveServePorts(fullStack, triedPorts) {
  const reservations = []
  const nextPort = async () => {
    let reservation
    do {
      reservation = await reservePort()
      reservations.push(reservation)
    } while (triedPorts.has(reservation.port))
    triedPorts.add(reservation.port)
    return reservation.port
  }
  const release = () => Promise.all(reservations.splice(0).map(({ close }) => close()))
  try {
    const port = await nextPort()
    const apiPort = fullStack ? await nextPort() : port
    return { port, apiPort, release }
  } catch (error) {
    await release()
    throw error
  }
}

async function prepareGoServeProject(project, label, liveEnv, serving, fullStack) {
  await checkBuild(project, label, liveEnv)
  if (!fullStack) {
    if (!liveEnv.DATABASE_URL) await checkOAuthConfiguration(project, liveEnv)
    return
  }
  const swap = await runCLI(
    ['swap', redisLimiter, '--replace', memoryLimiter, '--no-interactive'],
    project,
    serving,
  )
  assertCLI(swap, `${label} Redis browser wiring`)
  const state = JSON.parse(await readFile(join(project, 'api', 'molecule.go.json'), 'utf8'))
  assert.ok(
    state.injected.includes(redisLimiter) && !state.injected.includes(memoryLimiter),
    'The browser app uses its isolated Redis limiter.',
  )
  // Compile the Redis-enabled wiring before starting the service readiness check.
  const warmAPI = await execa('go', ['build', '-buildvcs=false', '-o', '.mlcl-build/', '.'], {
    cwd: join(project, 'api'),
    env: serving,
    reject: false,
    timeout: 8 * 60_000,
  })
  assertCLI(warmAPI, `${label} Redis API build`)
}

async function checkProject(project, label, env, fullStack, redis) {
  const database = env.DATABASE_URL ? 'postgresql' : 'sqlite'
  const receiptPath = join(project, 'node_modules', '.cache', `go-browser-${database}.json`)
  const browserEnv = fullStack
    ? {
        REDIS_URL: redis.href,
        RATE_LIMIT_REDIS_NAMESPACE: `go-browser-${database}-${randomUUID()}`,
        MOLECULE_GO_E2E_RECEIPT: receiptPath,
        MOLECULE_GO_E2E_DATABASE: database,
      }
    : {}
  const triedPorts = new Set()
  let liveEnv
  for (let attempt = 0; attempt < 2; attempt++) {
    const ports = await reserveServePorts(fullStack, triedPorts)
    let fixture
    try {
      const origin = `http://127.0.0.1:${ports.port}`
      fixture = await oauthFixture(origin)
      liveEnv = { ...env, ...fixture.env, PORT: String(ports.apiPort), CORS_ORIGINS: browserOrigin }
      const serving = { ...liveEnv, ...browserEnv }
      const args = [
        process.execPath,
        script,
        '--client',
        `${origin}/api`,
        ...(fullStack ? ['--full-stack'] : []),
      ]
      if (attempt === 0) await prepareGoServeProject(project, label, liveEnv, serving, fullStack)
      await ports.release()
      const serve = await runCLI(
        [
          'check',
          '--json',
          '--steps',
          'serve',
          '--ready',
          `${origin}/health/ready`,
          '--run',
          args.map(shellWord).join(' '),
        ],
        project,
        serving,
      )
      assertServeCheck(serve, `${label} unchanged-client serve check`, ports.port)
      break
    } catch (error) {
      if (attempt > 0 || !(error instanceof ServePortUnavailableError)) throw error
      console.log(`${label}: retrying once after a loopback port conflict.`)
    } finally {
      await Promise.all([ports.release(), fixture?.close()])
    }
  }
  console.log(`${label}: published Molecule auth client and HTTP checks passed.`)
  if (fullStack) {
    const journey = await readGoBrowserReceipt(receiptPath, database)
    const runtime = await identifyGoBrowserRuntime(project, runtimeModule, liveEnv)
    const swap = await runCLI(
      ['swap', memoryLimiter, '--replace', redisLimiter, '--no-interactive'],
      project,
      liveEnv,
    )
    assertCLI(swap, `${label} restore isolated unit-test wiring`)
    console.log(
      `${label}: Chromium ${journey.browserVersion}, generated test:e2e and live Redis passed.`,
    )
    return { journey, runtime }
  }
}

async function verifyDeferredRuntimeUpdate(project, env) {
  const moduleFile = join(project, 'go.mod')
  const sumFile = join(project, 'go.sum')
  const wiringFile = join(project, 'molecule_generated.go')
  const stateFile = join(project, 'molecule.go.json')
  const files = [moduleFile, sumFile, wiringFile, stateFile]
  const initial = await Promise.all(files.map((file) => readFile(file)))
  const restore = () => Promise.all(files.map((file, index) => writeFile(file, initial[index])))
  const offline = {
    ...env,
    GOWORK: 'off',
    GOPROXY: 'off',
    GOSUMDB: 'off',
    GONOPROXY: 'none',
    GOTOOLCHAIN: 'local',
    GOMODCACHE: join(project, 'go-offline-module-cache'),
  }
  const editModule = async (...args) => {
    const result = await execa('go', ['mod', 'edit', ...args], {
      cwd: project,
      env: offline,
      reject: false,
    })
    assertCLI(result, 'Offline Go module inspection or fixture setup')
    return result
  }
  const readModule = async () => cliReport(await editModule('-json'), 'Offline Go module')
  const runtimeVersion = (manifest) =>
    manifest.Require?.find(({ Path: path }) => path === runtimeModule)?.Version
  const current = runtimeVersion(await readModule())
  assert.ok(current && current !== legacyRuntimeVersion, 'The fixture starts at the registry pin.')

  async function verifyInjection({
    pkg,
    symbol,
    baseline,
    label,
    replaceVersion,
    expected = current,
  }) {
    await restore()
    const replacement = replaceVersion
      ? [`-replace=${runtimeModule}@${replaceVersion}=${runtimeModule}@${current}`]
      : []
    await editModule(`-require=${runtimeModule}@${baseline}`, ...replacement)
    const original = await readModule()
    assertCLI(
      await runCLI(['add', pkg, '--inject', '--no-install'], project, offline),
      `Offline injection for ${label}`,
    )
    const updated = await readModule()
    assert.equal(runtimeVersion(updated), expected, `The runtime pin is correct for ${label}.`)
    assert.deepEqual(updated.Replace, original.Replace, 'Explicit Go replacements are preserved.')
    const state = JSON.parse(await readFile(stateFile, 'utf8'))
    assert.ok(
      state.requested.includes(pkg) && state.injected.includes(pkg),
      'The offline selection records the injected resource.',
    )
    const wiring = await readFile(wiringFile, 'utf8')
    assert.equal(
      wiring.split(`app.${symbol},`).length - 1,
      1,
      'Offline injection writes the selected wiring once.',
    )
    assert.ok(
      (await readFile(sumFile)).equals(initial[1]),
      'Deferred installation preserves go.sum byte for byte.',
    )
  }

  try {
    for (const [label, replaceVersion, expected] of [
      ['legacy runtime without a replacement', undefined, current],
      ['legacy runtime with an effective replacement', legacyRuntimeVersion, legacyRuntimeVersion],
      ['legacy runtime with an inactive replacement', 'v0.0.0', current],
    ]) {
      await verifyInjection({
        pkg: tag,
        symbol: 'ResourceTag',
        baseline: legacyRuntimeVersion,
        label,
        replaceVersion,
        expected,
      })
    }
    for (const pkg of [
      '@molecule/api-resource-address',
      '@molecule/api-resource-bookmark',
      '@molecule/api-resource-follow',
    ]) {
      await verifyInjection({
        pkg,
        symbol: optionalResources[pkg],
        baseline: initialRuntimeVersion,
        label: `${pkg} on the initial scaffold runtime`,
      })
    }
  } finally {
    await restore()
  }
  console.log('Offline Go: deferred installation and version-qualified replacements passed.')
}

async function verifyNamedOAuthSwap(project, env, goApi) {
  const apple = '@molecule/api-oauth-apple'
  const github = '@molecule/api-oauth-github'
  const google = '@molecule/api-oauth-google'
  const discord = '@molecule/api-oauth-discord'
  const stateFile = join(project, 'molecule.go.json')
  const wiringFile = join(project, 'molecule_generated.go')
  const moduleFile = join(project, 'go.mod')
  assertCLI(
    await runCLI(['add', github, google, '--inject', '--no-install'], project, env),
    'Inject two named Go OAuth providers',
  )
  const before = await Promise.all(
    [stateFile, wiringFile, moduleFile].map((file) => readFile(file, 'utf8')),
  )
  const ambiguous = await runCLI(['swap', discord, '--no-interactive'], project, env)
  assert.ok(
    ambiguous.failed && ambiguous.stderr.includes('--replace'),
    'Ambiguous Go OAuth swap gives an explicit choice.',
  )
  assert.deepEqual(
    await Promise.all([stateFile, wiringFile, moduleFile].map((file) => readFile(file, 'utf8'))),
    before,
  )

  assertCLI(
    await runCLI(['swap', discord, '--replace', github, '--no-interactive'], project, env),
    'Replace only the selected Go OAuth provider',
  )
  const selection = JSON.parse(await readFile(stateFile, 'utf8'))
  for (const packages of [selection.requested, selection.injected]) {
    assert.ok(packages.includes(discord) && packages.includes(google) && !packages.includes(github))
  }
  const wiring = await readFile(wiringFile, 'utf8')
  assert.ok(
    wiring.includes('config.OAuthProviders["discord"]') &&
      wiring.includes('config.OAuthProviders["google"]') &&
      !wiring.includes('OAUTH_GITHUB_CLIENT_SECRET'),
    'Named OAuth swap scopes generated settings to the remaining providers.',
  )
  if (!process.env.MLCL_GO_RUNTIME_DIR) {
    const [version] = [goApi.version, goApi.packages[discord].minimumRuntime].sort(semver.rcompare)
    assert.ok(
      (await readFile(moduleFile, 'utf8')).includes(`${goApi.module} ${version}`),
      'Named swap pins the signed runtime that contains the new provider.',
    )
  }
  assertCLI(
    await runCLI(['swap', apple, '--replace', discord, '--no-interactive'], project, env),
    'Swap to the Apple form-post provider',
  )
  const appleSelection = JSON.parse(await readFile(stateFile, 'utf8'))
  for (const packages of [appleSelection.requested, appleSelection.injected]) {
    assert.ok(packages.includes(apple) && packages.includes(google) && !packages.includes(discord))
  }
  const appleWiring = await readFile(wiringFile, 'utf8')
  assert.ok(
    appleWiring.includes('config.OAuthProviders["apple"]') &&
      appleWiring.includes('OAUTH_APPLE_PRIVATE_KEY') &&
      !appleWiring.includes('OAUTH_DISCORD_CLIENT_SECRET'),
    'Apple swap renders only the selected providers and their credential settings.',
  )
}

async function verifyProject(root, type, pg, redis) {
  const project = join(root, `go-${type}`)
  const fullStack = type === 'full-stack'
  const api = fullStack ? join(project, 'api') : project
  const { goApi } = JSON.parse(await readFile(new URL('../registry.json', import.meta.url), 'utf8'))
  const [authority, alternative] = fullStack
    ? [casbinPermissions, customPermissions]
    : [customPermissions, casbinPermissions]
  const optional = [
    ...Object.entries(optionalResources).map(([pkg, resource]) => [pkg, `app.${resource},`]),
    ...Object.entries(goApi.packages).flatMap(([pkg, { library, localeCatalog }]) => [
      ...(library && pkg !== canvas
        ? [[pkg, new RegExp(`\\tgoLibrary\\d+ "[^"\\n]+/${library.path}"\\n`)]]
        : []),
      ...(localeCatalog ? [[pkg, `\t\t\t"${localeCatalog}",\n`]] : []),
    ]),
    [featureFlagsDatabase, 'config.FeatureFlags = flags'],
    [notificationDatabase, 'config.NotificationCenter = notifications'],
    [scrypt, '/bonds/password/scrypt"'],
    [memoryLimiter, '/bonds/ratelimit/memory"'],
    [authority, `/bonds/permissions/${fullStack ? 'casbin' : 'custom'}"`],
    ...oauthPackageNames.map((pkg) => [
      pkg,
      `config.OAuthProviders["${pkg.slice(pkg.lastIndexOf('-') + 1)}"]`,
    ]),
  ]
  const fixtureSecret = randomBytes(32).toString('hex')
  const env = {
    DATABASE_PATH: join(api, 'go-scaffold.sqlite'),
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    JWT_SECRET: randomBytes(32).toString('hex'),
    SECURE_COOKIES: 'false',
    PARTITIONED_COOKIES: 'false',
    OAUTH_GOOGLE_CLIENT_SECRET: fixtureSecret,
  }
  const create = await runCLI(
    [
      'create',
      project,
      '--type',
      type,
      '--backend',
      'go',
      ...(fullStack ? ['--framework', 'react'] : []),
      '--packages',
      [sqlite, ...(fullStack ? [settings, ...optional.map(([pkg]) => pkg)] : [user])].join(','),
      '--no-interactive',
      '--no-verify',
      '--json',
    ],
    root,
    env,
  )
  const created = cliReport(create, `${type} create`)
  assertCLI(create, `${type} create`)
  assert.ok(created.ok && created.language === 'go', `Create reported the ${type} Go project.`)
  assert.ok(created.packages?.includes(user), 'The scaffold includes the required user resource.')
  assert.ok(
    created.packages?.includes(featureFlags) === fullStack,
    'Create includes the feature flags interface when its provider is requested.',
  )
  assert.ok(
    created.packages?.includes(notificationCenter) === fullStack &&
      created.packages?.includes(rateLimit) === fullStack,
    'Create resolves the notification and rate limiter interfaces only for selected capabilities.',
  )
  assert.equal(
    created.packages?.includes(permissions),
    fullStack,
    'Only the requested permissions provider requires its interface.',
  )
  assert.equal(
    created.packages?.includes(payments),
    fullStack,
    'Billing resolves its core interfaces.',
  )
  const mainFile = join(api, 'main.go')
  const managedFile = join(api, 'molecule_generated.go')
  const moduleFile = join(api, 'go.mod')
  const scaffoldState = JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8'))
  const runtimeFloors = scaffoldState.injected
    .map((name) => goApi.packages[name]?.minimumRuntime)
    .filter((version) => version !== undefined)
  const [scaffoldRuntime] = [goApi.version, ...runtimeFloors].sort(semver.rcompare)
  assert.ok(
    (await readFile(moduleFile, 'utf8')).includes(`${goApi.module} ${scaffoldRuntime}`),
    'Create pins the Go runtime required by the selected packages.',
  )
  const main = await readFile(mainFile, 'utf8')
  const createdWiring = await readFile(managedFile, 'utf8')
  assert.equal(created.packages?.includes(product), fullStack, 'Create resolves the cart catalog.')
  assert.equal(
    createdWiring.includes('app.ResourceProduct,'),
    fullStack,
    'Create wires the product dependency when the cart is selected.',
  )
  assert.equal(
    created.packages?.includes(canvas),
    fullStack,
    'Animation resolves canvas rendering.',
  )
  for (const [pkg, entry] of optional) {
    assert.ok(
      created.packages?.includes(pkg) === fullStack,
      `Create selects ${pkg} only when requested.`,
    )
    assert.equal(
      createdWiring.split(entry).length > 1,
      fullStack,
      `Create wires ${pkg} only when requested.`,
    )
  }
  if (fullStack) {
    await verifyLibraryCatalog(api, goApi)
    assert.ok(
      created.packages?.includes(settings),
      'The React browser scaffold includes account settings.',
    )
    const example = await readFile(join(api, '.env.example'), 'utf8')
    assert.ok(
      example.includes('APP_ORIGIN=\n') &&
        oauthCredentialNames.every((name) => example.includes(`${name}=\n`)) &&
        !example.includes(fixtureSecret),
      'The example environment declares blank OAuth settings.',
    )
  }
  const legacy = !fullStack && !process.env.MLCL_GO_RUNTIME_DIR
  if (legacy) {
    await verifyDeferredRuntimeUpdate(project, env)
    const edit = await execa(
      'go',
      ['mod', 'edit', `-require=${runtimeModule}@${legacyRuntimeVersion}`],
      {
        cwd: api,
        env: { GOWORK: 'off' },
        reject: false,
      },
    )
    assertCLI(edit, 'Prepare a project pinned before Go OAuth support')
    assertCLI(
      await runCLI(['add', tag, '--inject'], project, env),
      'Inject tags into an older project',
    )
    assert.ok(
      !(await readFile(moduleFile, 'utf8')).includes(legacyRuntimeVersion),
      'Inject upgrades the older runtime for tags without a permissions or OAuth provider.',
    )
  }
  if (!fullStack) {
    await verifyNamedOAuthSwap(project, env, goApi)
    assertCLI(
      await runCLI(['swap', scrypt, '--replace', bcrypt, '--no-interactive'], project, env),
      'Swap Go bcrypt to scrypt',
    )
    const before = await readFile(managedFile, 'utf8')
    assertCLI(await runCLI(['add', cart], project, env), 'Select the cart for later injection')
    const planned = JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8'))
    assert.ok(
      planned.requested.includes(product) &&
        !planned.injected.includes(cart) &&
        !planned.injected.includes(product),
      'Selecting a cart resolves its product dependency before either resource is injected.',
    )
    assert.equal(await readFile(managedFile, 'utf8'), before, 'Selection preserves live wiring.')
  }
  const packages = [user, device, apiKey, ...optional.map(([pkg]) => pkg)]
  const add = () => runCLI(['add', ...packages, '--inject'], project, env)
  assertCLI(await add(), `${type} add --inject`)
  const firstWiring = await readFile(managedFile, 'utf8')
  const downgrade = await runCLI(
    ['swap', bcrypt, '--replace', scrypt, '--no-interactive'],
    project,
    env,
  )
  assert.ok(downgrade.failed, 'A scaffold with scrypt credentials requires a migration to bcrypt.')
  assert.match(
    downgrade.stderr ?? '',
    /Migrate existing scrypt credentials before selecting bcrypt/,
  )
  assert.equal(await readFile(managedFile, 'utf8'), firstWiring)
  assert.ok(
    !firstWiring.includes(fixtureSecret),
    'Go wiring reads OAuth credentials from the environment.',
  )
  if (legacy) {
    assert.ok(
      !(await readFile(moduleFile, 'utf8')).includes(legacyRuntimeVersion),
      'Inject upgrades the older runtime pin.',
    )
  }
  for (const [pkg, entry] of optional) {
    assert.equal(firstWiring.split(entry).length - 1, 1, `Add --inject wires ${pkg} once.`)
  }
  assertCLI(await add(), `${type} repeated add --inject`)
  assert.ok(
    (await readFile(managedFile, 'utf8')) === firstWiring,
    'Repeated injection is idempotent.',
  )
  assert.ok((await readFile(mainFile, 'utf8')) === main, 'Injection preserves main.go.')
  const state = JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8'))
  assert.ok(state.injected.includes(canvas), 'Animation injection includes canvas rendering.')
  assert.equal(firstWiring.split('/utilities/canvasrender"').length - 1, 1)
  assert.ok(state.injected.includes('@molecule/api-queue'), 'Queued rendering includes the queue.')
  assert.ok(state.injected.includes(payments), 'Billing injection includes its core interfaces.')
  assert.ok(
    state.injected.includes(product),
    'Cart injection includes its canonical catalog package.',
  )
  assert.equal(
    firstWiring.split('app.ResourceProduct,').length - 1,
    1,
    'Cart injection wires one catalog.',
  )
  assert.ok(
    state.injected.includes(permissions),
    'The selected permissions provider resolves its interface.',
  )
  assert.ok(
    (await runCLI(['add', alternative, '--inject'], project, env)).failed,
    'A second permissions provider cannot overwrite the selected provider.',
  )
  assert.equal(
    await readFile(managedFile, 'utf8'),
    firstWiring,
    'Conflicting permissions preserve generated wiring.',
  )
  assert.deepEqual(
    JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8')),
    state,
    'Conflicting permissions preserve package selection.',
  )
  if (!fullStack) {
    for (const [next, previous] of [
      [alternative, authority],
      [authority, alternative],
    ]) {
      assertCLI(
        await runCLI(['swap', next, '--replace', previous, '--no-interactive'], project, env),
        'Swap the active Go permissions provider',
      )
      const selection = JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8'))
      for (const packages of [selection.requested, selection.injected]) {
        assert.ok(packages.includes(next) && !packages.includes(previous))
        assert.ok(packages.includes(permissions))
      }
      const provider = next === customPermissions ? 'custom' : 'casbin'
      const wiring = await readFile(managedFile, 'utf8')
      assert.ok(wiring.includes(`/bonds/permissions/${provider}"`))
      assert.equal(await readFile(mainFile, 'utf8'), main, 'Permissions swap preserves main.go.')
    }
    assert.equal(await readFile(managedFile, 'utf8'), firstWiring)
    assert.deepEqual(JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8')), state)
  }
  assert.ok(
    state.injected.includes(featureFlags),
    'The provider resolves its feature flags interface.',
  )
  assert.ok(
    state.injected.includes(notificationCenter) && state.injected.includes(rateLimit),
    'The injected providers resolve their interfaces.',
  )
  const providersProbe = await readFile(new URL('./verify-go-providers.go.tpl', import.meta.url))
  await writeFile(join(api, 'providers_contract_test.go'), providersProbe, { flag: 'wx' })
  const mediaProbe = await readFile(new URL('./verify-go-media.go.tpl', import.meta.url))
  await writeFile(join(api, 'media_contract_test.go'), mediaProbe, { flag: 'wx' })
  const accessProbe = await readFile(new URL('./verify-go-access.go.tpl', import.meta.url))
  await writeFile(join(api, 'access_contract_test.go'), accessProbe, { flag: 'wx' })
  const commerceProbe = await readFile(new URL('./verify-go-commerce.go.tpl', import.meta.url))
  await writeFile(join(api, 'catalog_contract_test.go'), commerceProbe, { flag: 'wx' })
  const purchasingProbe = await readFile(new URL('./verify-go-purchasing.go.tpl', import.meta.url))
  await writeFile(join(api, 'purchasing_contract_test.go'), purchasingProbe, { flag: 'wx' })
  const configuredProbe = await readFile(
    new URL('./verify-go-configured-access.go.tpl', import.meta.url),
  )
  await writeFile(join(api, 'configured_access_contract_test.go'), configuredProbe, { flag: 'wx' })
  const wikiProbe = await readFile(new URL('./verify-go-wiki.go.tpl', import.meta.url))
  await writeFile(join(api, 'wiki_contract_test.go'), wikiProbe, { flag: 'wx' })
  const courseGradeProbe = await readFile(
    new URL('./verify-go-course-grade.go.tpl', import.meta.url),
  )
  await writeFile(join(api, 'course_grade_contract_test.go'), courseGradeProbe, { flag: 'wx' })
  const policyProbe = await readFile(new URL('./verify-go-host-policies.go.tpl', import.meta.url))
  await writeFile(join(api, 'host_policies_contract_test.go'), policyProbe, { flag: 'wx' })
  if (fullStack) {
    const browserSpec = await readFile(new URL('./verify-go-browser.spec.ts.tpl', import.meta.url))
    await writeFile(join(project, 'app', 'e2e', 'verify-go-browser.spec.ts'), browserSpec, {
      flag: 'wx',
    })
  }
  const sqliteReceipt = await checkProject(project, `${type} SQLite`, env, fullStack, redis)

  // A syntax error in the actual generated app must fail through the normal CLI check.
  try {
    await writeFile(managedFile, firstWiring + '\nthis is invalid Go\n')
    const broken = await runCLI(['check', '--steps', 'typecheck', '--json'], project, env)
    const report = cliReport(broken, `${type} broken check`)
    assert.ok(
      !report.ok && report.results?.some(({ status }) => status === 'failed'),
      'Check reports broken wiring.',
    )
    assert.ok(
      (await runCLI(['check', '--steps', 'typecheck'], project, env)).failed,
      'Check exits unsuccessfully for broken wiring.',
    )
  } finally {
    await writeFile(managedFile, firstWiring)
  }

  let postgresReceipt
  await withPostgreSQL(pg, async (databaseURL) => {
    const pgEnv = {
      ...env,
      DATABASE_URL: databaseURL,
      MOLECULE_TEST_POSTGRESQL_URL: databaseURL,
    }
    assertCLI(
      await runCLI(['swap', postgresql, '--replace', sqlite, '--no-interactive'], project, pgEnv),
      `${type} PostgreSQL swap`,
    )
    const state = JSON.parse(await readFile(join(api, 'molecule.go.json'), 'utf8'))
    assert.ok(
      state.injected.includes(postgresql) && !state.injected.includes(sqlite),
      'Swap changed the configured database.',
    )
    assert.ok((await readFile(mainFile, 'utf8')) === main, 'Swap preserves main.go.')
    postgresReceipt = await checkProject(project, `${type} PostgreSQL`, pgEnv, fullStack, redis)
  })
  return fullStack ? [sqliteReceipt, postgresReceipt] : []
}

function localRedisAddress(address) {
  let url
  try {
    url = new URL(address)
  } catch (error) {
    throw new Error('Use a valid local Redis URL for scaffold lifecycle verification.', {
      cause: error,
    })
  }
  assert.ok(
    ['redis:', 'rediss:'].includes(url.protocol) &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname),
    'Redis lifecycle verification requires a loopback Redis server.',
  )
  return url
}

async function verifyRedis(root, address) {
  const url = new URL(address.href)
  const project = join(root, 'go-redis')
  const namespace = `go-${randomUUID()}`
  url.searchParams.set('client_name', `${namespace}-app`)
  const env = {
    DATABASE_PATH: join(project, 'go-redis.sqlite'),
    JWT_SECRET: randomBytes(32).toString('hex'),
    REDIS_URL: url.href,
    RATE_LIMIT_REDIS_NAMESPACE: namespace,
  }
  const create = await runCLI(
    [
      'create',
      project,
      '--type',
      'api',
      '--language',
      'go',
      '--packages',
      memoryLimiter,
      '--no-interactive',
      '--no-verify',
      '--json',
    ],
    root,
    env,
  )
  assertCLI(create, 'Redis fixture creation')
  const managedFile = join(project, 'molecule_generated.go')
  const useMemory = await readFile(managedFile, 'utf8')
  const duplicate = await runCLI(['add', redisLimiter, '--inject'], project, env)
  assert.ok(
    duplicate.failed && (await readFile(managedFile, 'utf8')) === useMemory,
    'Adding a second rate limiter leaves existing wiring intact.',
  )
  const swap = await runCLI(
    ['swap', redisLimiter, '--replace', memoryLimiter, '--no-interactive'],
    project,
    env,
  )
  assertCLI(swap, 'Redis fixture rate limiter swap')
  const state = JSON.parse(await readFile(join(project, 'molecule.go.json'), 'utf8'))
  assert.ok(
    state.injected.includes(redisLimiter) && !state.injected.includes(memoryLimiter),
    'Swap selects Redis alone.',
  )

  const unused = await reservePort()
  await unused.close()
  for (const [changes, message] of [
    [{ REDIS_URL: '' }, 'configure REDIS_URL'],
    [{ RATE_LIMIT_REDIS_NAMESPACE: '' }, 'configure RATE_LIMIT_REDIS_NAMESPACE'],
    [
      { REDIS_URL: `redis://127.0.0.1:${unused.port}` },
      'could not initialize the Redis rate limiter',
    ],
  ]) {
    const result = await runCLI(['check', '--steps', 'unit', '--json'], project, {
      ...env,
      ...changes,
    })
    const report = cliReport(result, 'Unconfigured Redis scaffold check')
    assert.ok(
      !report.ok &&
        report.results?.some(
          ({ status, errors }) =>
            status === 'failed' && errors.some((error) => error.includes(message)),
        ),
      'The Go scaffold fails closed with missing or unavailable Redis settings.',
    )
  }
  const probe = await readFile(new URL('./verify-go-redis.go.tpl', import.meta.url))
  await writeFile(join(project, 'redis_contract_test.go'), probe, { flag: 'wx' })
  const tidy = await execa('go', ['mod', 'tidy'], {
    cwd: project,
    env: { GOWORK: 'off' },
    reject: false,
  })
  assertCLI(tidy, 'Redis lifecycle fixture dependency check')
  await checkBuild(project, 'Local Redis lifecycle', env)
  console.log('Local Redis: provider swap, fail-closed behavior and connection cleanup passed.')
}

async function verifyRealtime(root) {
  const project = join(root, 'go-realtime')
  const sse = '@molecule/api-realtime-sse'
  const ws = '@molecule/api-realtime-ws'
  const socketio = '@molecule/api-realtime-socketio'
  const env = { DATABASE_URL: '', MOLECULE_TEST_POSTGRESQL_URL: '' }
  assertCLI(
    await runCLI(
      ['create', project, '--type', 'api', '--language', 'go', '--no-interactive', '--no-verify'],
      root,
      env,
    ),
    'Create isolated Go realtime scaffold',
  )
  const main = await readFile(join(project, 'main.go'), 'utf8')
  assertCLI(await runCLI(['add', sse, '--inject'], project, env), 'Inject Go SSE')
  const conflicting = await runCLI(['add', ws, '--inject'], project, env)
  assert.ok(conflicting.failed, 'Adding a second realtime transport must fail.')
  const probe = await readFile(new URL('./verify-go-realtime.go.tpl', import.meta.url))
  await writeFile(join(project, 'realtime_contract_test.go'), probe, { flag: 'wx' })
  assertCLI(
    await execa('go', ['mod', 'tidy'], { cwd: project, reject: false }),
    'Resolve realtime probe dependencies',
  )
  for (const [provider, previous, route] of [
    [sse, undefined, '/sse'],
    [ws, sse, '/ws'],
    [socketio, ws, '/socket.io'],
  ]) {
    if (previous) {
      assertCLI(
        await runCLI(['swap', provider, '--replace', previous, '--no-interactive'], project, env),
        `Swap Go realtime to ${provider}`,
      )
    }
    await checkBuild(project, `Go realtime ${route}`, { ...env, GO_SCAFFOLD_REALTIME_ROUTE: route })
  }
  assert.equal(
    await readFile(join(project, 'main.go'), 'utf8'),
    main,
    'Realtime swaps preserve application code.',
  )
  console.log(
    'Go realtime: authenticated SSE, WebSocket and Socket.IO passed across provider swaps.',
  )
}

async function verifyExternalAuth(root) {
  const project = join(root, 'go-external-auth')
  const packageName = '@molecule/api-external-auth-supabase'
  const env = {
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    SUPABASE_URL: 'http://127.0.0.1:1',
    SUPABASE_ANON_KEY: 'go-scaffold-public',
    SUPABASE_SERVICE_ROLE_KEY: '',
  }
  assertCLI(
    await runCLI(
      [
        'create',
        project,
        '--type',
        'api',
        '--language',
        'go',
        '--packages',
        packageName,
        '--no-interactive',
        '--no-verify',
      ],
      root,
      env,
    ),
    'Create isolated Go external authentication scaffold',
  )
  assertCLI(
    await runCLI(['add', packageName, '--inject'], project, env),
    'Inject Supabase identity verification',
  )
  const example = await readFile(join(project, '.env.example'), 'utf8')
  assert.ok(example.includes('SUPABASE_URL=\n') && example.includes('SUPABASE_ANON_KEY=\n'))
  const probe = await readFile(new URL('./verify-go-external-auth.go.tpl', import.meta.url))
  await writeFile(join(project, 'external_auth_contract_test.go'), probe, { flag: 'wx' })
  await checkBuild(project, 'Go external authentication', env)
  console.log('Go external authentication passed against the isolated Supabase protocol fixture.')
}

async function verifyChatProviders(root) {
  const project = join(root, 'go-chat')
  const openai = '@molecule/api-ai-openai'
  const moonshot = '@molecule/api-ai-moonshot'
  const google = '@molecule/api-ai-google'
  const env = {
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    AI_CHAT_DEFAULT_PROVIDER: '',
    OPENAI_API_KEY: 'go-openai',
    OPENAI_BASE_URL: 'http://127.0.0.1:1',
    MOONSHOT_API_KEY: 'go-moonshot',
    MOONSHOT_BASE_URL: 'http://127.0.0.1:1',
    MOONSHOT_COMPLETIONS_PATH: '/v1/chat/completions',
    GOOGLE_AI_API_KEY: 'go-google',
    GOOGLE_AI_BASE_URL: 'http://127.0.0.1:1',
  }
  assertCLI(
    await runCLI(
      [
        'create',
        project,
        '--type',
        'api',
        '--language',
        'go',
        '--packages',
        openai,
        '--no-interactive',
        '--no-verify',
      ],
      root,
      env,
    ),
    'Create Go API with a named chat provider',
  )
  const example = await readFile(join(project, '.env.example'), 'utf8')
  assert.match(example, /^OPENAI_API_KEY=$/m)
  assert.match(example, /^AI_CHAT_DEFAULT_PROVIDER=$/m)
  const main = await readFile(join(project, 'main.go'), 'utf8')
  assertCLI(await runCLI(['add', moonshot, '--inject'], project, env), 'Add named Moonshot chat')
  const probe = await readFile(new URL('./verify-go-chat.go.tpl', import.meta.url))
  await writeFile(join(project, 'chat_contract_test.go'), probe, { flag: 'wx' })
  await checkBuild(project, 'OpenAI and Moonshot chat', {
    ...env,
    GO_SCAFFOLD_CHAT_SECONDARY: 'moonshot',
  })
  const unspecified = await runCLI(['swap', google, '--no-interactive'], project, env)
  assert.ok(unspecified.failed, 'A swap with several chat providers must require --replace.')
  assertCLI(
    await runCLI(['swap', google, '--replace', moonshot, '--no-interactive'], project, env),
    'Swap named Moonshot chat for Google',
  )
  await checkBuild(project, 'OpenAI and Google chat', {
    ...env,
    GO_SCAFFOLD_CHAT_SECONDARY: 'google',
  })
  assert.equal(
    await readFile(join(project, 'main.go'), 'utf8'),
    main,
    'Chat swaps preserve application code.',
  )
  console.log(
    'Go chat providers passed named resolution, default selection, and request fixtures across a swap.',
  )
}

async function verifyESign(root) {
  const project = join(root, 'go-esign')
  const env = {
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    HELLOSIGN_API_KEY: 'go-scaffold-esign',
    HELLOSIGN_BASE_URL: 'http://127.0.0.1:1/v3',
    HELLOSIGN_LIVE_REQUESTS: 'false',
  }
  assertCLI(
    await runCLI(
      ['create', project, '--type', 'api', '--language', 'go', '--no-interactive', '--no-verify'],
      root,
      env,
    ),
    'Create Go e-signature fixture',
  )
  const main = await readFile(join(project, 'main.go'), 'utf8')
  assertCLI(
    await runCLI(['add', '@molecule/api-esign-hellosign', '--inject'], project, env),
    'Inject Go Dropbox Sign',
  )
  assert.equal(await readFile(join(project, 'main.go'), 'utf8'), main)
  const probe = await readFile(new URL('./verify-go-esign.go.tpl', import.meta.url))
  await writeFile(join(project, 'esign_contract_test.go'), probe, { flag: 'wx' })
  await checkBuild(project, 'Go Dropbox Sign', env)
  console.log('Go Dropbox Sign passed startup and safe test invitation checks.')
}

async function verifyKYC(root) {
  const project = join(root, 'go-identity-verification')
  const env = {
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    STRIPE_SECRET_KEY: '',
    STRIPE_IDENTITY_WEBHOOK_SECRET: 'go-scaffold-identity-webhook-fixture',
    STRIPE_IDENTITY_METADATA_NAMESPACE: 'go-',
  }
  assertCLI(
    await runCLI(
      ['create', project, '--type', 'api', '--language', 'go', '--no-interactive', '--no-verify'],
      root,
      env,
    ),
    'Create Go identity verification fixture',
  )
  const main = await readFile(join(project, 'main.go'), 'utf8')
  assertCLI(
    await runCLI(['add', '@molecule/api-kyc-stripe-identity', '--inject'], project, env),
    'Inject Go Stripe Identity',
  )
  const probe = await readFile(new URL('./verify-go-kyc.go.tpl', import.meta.url))
  await writeFile(join(project, 'kyc_contract_test.go'), probe, { flag: 'wx' })
  await checkBuild(project, 'Go Stripe Identity', env)
  assert.equal(await readFile(join(project, 'main.go'), 'utf8'), main)
  console.log('Go Stripe Identity passed scoped registration and webhook verification.')
}

async function verifyModeration(root) {
  const project = join(root, 'go-moderation')
  const openai = '@molecule/api-content-moderation-openai'
  const molecule = '@molecule/api-content-moderation-molecule'
  const env = {
    DATABASE_URL: '',
    MOLECULE_TEST_POSTGRESQL_URL: '',
    OPENAI_API_KEY: 'go-openai',
    OPENAI_MODERATION_BASE_URL: 'http://127.0.0.1:1',
    MOLECULE_API_KEY: 'go-molecule',
    MOLECULE_SERVICES_URL: 'http://127.0.0.1:1',
  }
  assertCLI(
    await runCLI(
      ['create', project, '--type', 'api', '--language', 'go', '--no-interactive', '--no-verify'],
      root,
      env,
    ),
    'Create Go content moderation fixture',
  )
  const main = await readFile(join(project, 'main.go'), 'utf8')
  assertCLI(await runCLI(['add', openai, '--inject'], project, env), 'Inject Go OpenAI moderation')
  const duplicate = await runCLI(['add', molecule, '--inject'], project, env)
  assert.ok(duplicate.failed, 'Several default classifiers must require a provider swap.')
  const probe = await readFile(new URL('./verify-go-moderation.go.tpl', import.meta.url))
  await writeFile(join(project, 'moderation_contract_test.go'), probe, { flag: 'wx' })
  await checkBuild(project, 'Go OpenAI content moderation', {
    ...env,
    GO_SCAFFOLD_CLASSIFIER: 'openai',
  })
  assertCLI(
    await runCLI(['swap', molecule, '--replace', openai, '--no-interactive'], project, env),
    'Swap Go moderation to Molecule',
  )
  await checkBuild(project, 'Go Molecule content moderation', {
    ...env,
    GO_SCAFFOLD_CLASSIFIER: 'molecule',
  })
  assert.equal(await readFile(join(project, 'main.go'), 'utf8'), main)
  console.log('Go content moderation passed classification checks across a provider swap.')
}

async function verifyLibraryCatalog(api, goApi) {
  const module = await execa('go', ['list', '-m', '-f', '{{.Dir}}', goApi.module], {
    cwd: api,
    reject: false,
  })
  assertCLI(module, 'Locate the selected Go runtime')
  assert.ok(module.stdout, 'The selected Go runtime has no installed module directory.')
  const { packages } = JSON.parse(await readFile(join(module.stdout, 'parity.json'), 'utf8'))
  assert.deepEqual(Object.keys(goApi.packages).sort(), Object.keys(packages).sort())
  console.log(
    `Go registry matches all ${Object.keys(packages).length} packages in the selected runtime.`,
  )
}

async function verify() {
  const pg = process.env.MOLECULE_TEST_POSTGRESQL_URL
  assert.ok(pg, 'Set MOLECULE_TEST_POSTGRESQL_URL to a PostgreSQL role with CREATEDB.')
  assert.ok(
    process.env.MOLECULE_TEST_REDIS_URL,
    'Set MOLECULE_TEST_REDIS_URL to a local Redis server.',
  )
  const redis = localRedisAddress(process.env.MOLECULE_TEST_REDIS_URL)
  const root = await mkdtemp(join(tmpdir(), 'mlcl-go-'))
  const fixture = async (exercise) => {
    const directory = await mkdtemp(join(root, 'go-check-'))
    try {
      return await exercise(directory)
    } finally {
      await rm(directory, { force: true, recursive: true })
    }
  }
  try {
    await fixture((directory) => verifyProject(directory, 'api', pg, redis))
    const receipts = await fixture((directory) => verifyProject(directory, 'full-stack', pg, redis))
    const receiptDir = process.env.MOLECULE_GO_E2E_RECEIPT_DIR
    await writeGoBrowserReceipts(receiptDir, receipts, 'pending')
    try {
      await fixture((directory) => verifyRedis(directory, redis))
    } catch (error) {
      await writeGoBrowserReceipts(receiptDir, receipts, 'failed')
      throw error
    }
    await writeGoBrowserReceipts(receiptDir, receipts, 'passed')
    await fixture(verifyRealtime)
    await fixture(verifyExternalAuth)
    await fixture(verifyChatProviders)
    await fixture(verifyESign)
    await fixture(verifyKYC)
    await fixture(verifyModeration)
  } finally {
    await rm(root, { force: true, recursive: true })
  }
}

const clientOnly = process.argv[2] === '--client'
try {
  if (clientOnly) {
    await exerciseClient(process.argv[3], process.argv[4] === '--full-stack')
    if (process.env.MOLECULE_GO_E2E_RECEIPT) {
      await runGeneratedGoBrowser(
        process.cwd(),
        new URL(process.argv[3]).origin,
        process.env.MOLECULE_GO_E2E_RECEIPT,
        process.env.MOLECULE_GO_E2E_DATABASE,
      )
    }
  } else {
    await verify()
  }
} catch (error) {
  console.error(
    `${clientOnly ? 'Go client assertion failed' : 'Go backend verification failed'}. ${error.message}`,
  )
  process.exitCode = 1
}
