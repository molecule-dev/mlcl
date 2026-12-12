# Rust backend

With Cargo and Clippy installed, create a standalone API or a React workspace.

```sh
mlcl create example-api --language rust --type api
mlcl create example-stack --backend rust --type full-stack --framework react
```

A standalone project runs with `cargo run --locked` and listens on `127.0.0.1:3000`. In a full-stack project, run `npm run dev` from the root to start Axum on `127.0.0.1:4000` and the React app through Vite. Vite proxies `/api` and `/health` to Axum. Export `MOLECULE_LISTEN_ADDR` to change the API listener and its Vite proxy target together. The API exposes `/health`, `/health/live`, and `/health/ready`, and includes password signup, device-backed sessions, scoped API keys, and TOTP enrollment.

The scaffold generates a session signing key in the API’s ignored `.env` file. Keep the same `MOLECULE_SESSION_KEY` across replicas. Use HTTPS for production requests.

For asymmetric session signing, set `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY`, or mount `jwt_private_key.pem` and `jwt_public_key.pem` in `JWT_KEYS_DIR/{NODE_ENV}`. `JWT_ALGORITHM` defaults to `RS256`. RSA can derive the public key from the private key. `ES256`, `ES384`, and `ES512` require matching private and public keys. Keep the same signing keys and algorithm across replicas.

Set `JWT_EXPIRES_TIME` in whole seconds to change the signed session and cookie lifetime. The default is seven days.
Set `JWT_REFRESH_TIME` in milliseconds to change how old a valid session must be before `GET /users/me` renews it. The default is 30 minutes. For browser sessions, the API renews the HttpOnly cookie and retains the user and device identities.

The account routes use the application's `JWT`, `PASSWORD`, and `TWO_FACTOR` bonds. Register a replacement provider before creating `Auth` to apply it to account routes and application code that uses the same registry.

Run `mlcl add @molecule/api-sms-twilio --inject` or `mlcl add @molecule/api-sms-vonage --inject` to provide a single SMS transport to application code through `SmsClient`. Use `mlcl swap @molecule/api-sms-vonage --replace @molecule/api-sms-twilio` to change the active transport. Set the selected provider's credentials and sender in the API environment. Startup can proceed while credentials are missing, and attempts to send return a configuration error. Vonage delivery status arrives through the callback URL provided by the application.

The scaffold uses SQLite by default. To switch to PostgreSQL, run `mlcl swap @molecule/api-database-postgresql` and set `DATABASE_URL` in the API environment. The swap updates the project configuration and leaves data migration to the application. PostgreSQL startup opens the target database before applying migrations. If the database is missing, startup creates it when the configured PostgreSQL role has permission to do so. Connections to existing databases use the role's normal privileges. Set `DATABASE_POOL_MAX` to a positive connection limit per API process. The default is 10. To load the standard CORS origin settings at startup, run `mlcl add @molecule/api-middleware-cors-express --inject`.

Inject API translations with `mlcl add @molecule/api-locales-resource @molecule/api-locales-config --inject`. The Rust scaffold supports all 37 synced API locale packages. The API uses English by default. Set `MOLECULE_API_LOCALE` to a language tag included by an injected package, such as `fr`, and restart the API. The selected provider supplies translated messages to resources and configuration diagnostics that use the application’s i18n bond.

Put ordered `.sql` migrations in `migrations/` inside the Rust API directory. Startup applies pending files before opening the listener and records each successful file in `_molecule_migrations`. Put schema changes in a new file. A failed file rolls back and prevents startup. SQLite translates the common PostgreSQL UUID, timestamp, JSON default, and index syntax used by shared setup files. Startup reports migration reconciliation warnings with the file, table, column, and typed reason.

Run `mlcl add @molecule/api-resource-address --inject` to enable `/api/addresses`. The resource stores shipping and billing addresses for the signed-in user and installs its schema at startup.

Run `mlcl add @molecule/api-resource-bookmark --inject` for `/api/bookmarks` and `mlcl add @molecule/api-notifications-preferences --inject` for `/api/me/notification-preferences`. These resources also install their schemas at startup.

Run `mlcl add @molecule/api-resource-notification --inject` for `/api/notifications`, its unread count, read status, and preferences. MLCL wires the database notification center automatically. Application code creates notifications through the bonded `NotificationCenter` provider.

Inject `@molecule/api-resource-follow` for follow relationships, `@molecule/api-resource-reaction` for reactions, or `@molecule/api-resource-feature-flag` for flag administration under `/api/flags`. Reaction access policies use the application's shared bond registry.

Run `mlcl add @molecule/api-resource-comment --inject` for threaded comments and their stable numbers. The scaffold enables the memory rate limiter with separate buckets for comment creation and edits or deletions. At startup the generated API checks that its database and any rate limiter required by the injected resources are registered before it binds the listening socket. Private attachments and parent moderators use the same named access policies as reactions. The generated API installs cleanup for deleted accounts and articles after their tables exist.

Run `mlcl add @molecule/api-resource-article --inject` for articles on SQLite or PostgreSQL. Public `GET` routes list articles at `/api/articles`, read by slug at `/api/articles/{slug}`, and list tags at `/api/articles/tags`. Signed-in users create articles with `POST /api/articles` using `title` and `body`. New articles are published by default. Send `status: "draft"` to save an article that only its author can read. Authors update or delete their articles with `PUT` or `DELETE` on the slug route.

Draft listings require the author's session. Published article slugs stay stable when the title changes. Send `preserveSlug: false` to change the slug explicitly. The public create and update routes ignore client-supplied metadata.

Injecting articles registers named attachment access policies for `article` and `articles`. Once named policies are enabled, comments and reactions deny access for unmatched parent types by default. To attach comments or reactions to another resource type, implement `ParentPolicy` and register it under `molecule_api::resource::PARENT_ACCESS` with `bonds.bond_named`, using the parent type as the bond name.

Inject `@molecule/api-resource-follow` to enable `GET /api/articles/feed` for signed-in users. Inject `@molecule/api-resource-reaction` to enable `POST` and `DELETE` on `/api/articles/{slug}/favorite`.

Run `mlcl add @molecule/api-resource-thread --inject` for threads scoped to their creators on SQLite or PostgreSQL. Use `GET` and `POST` on `/api/threads` to list and create threads. Use `GET`, `PATCH`, or `DELETE` on `/api/threads/{id}` to read, update, or remove one. Set `closed: true` to close a thread to new messages.

Use `GET` or `POST` on `/api/threads/{id}/messages` to list or send messages. Send the message text as `body`. Use `PUT` or `DELETE` on `/api/threads/messages/{messageId}` to edit or delete an authored message. Mark a thread as read with `POST /api/threads/{id}/read` and a `lastReadMessageId`, or get the caller's unread thread count from `GET /api/threads/unread`.

Run `mlcl add @molecule/api-resource-message --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Signed-in users get or create a two-person conversation with `POST /api/message-threads` and the other user's UUID as `participantId`. Only participants can read the thread or its messages. Use `GET /api/message-threads` to list conversations and `GET /api/message-threads/{threadId}` for details. Use `GET` and `POST` on `/api/message-threads/{threadId}/messages` to list and send messages. Send a `body` and optional `attachments` with `url` and `mime` fields.

Send `POST /api/message-threads/{threadId}/read` to clear the caller's unread count for that thread. `GET /api/message-threads/unread-count` returns the caller's aggregate `unreadCount`. Only the sender can edit a message's `body` with `PATCH /api/message-threads/messages/{messageId}` or delete it with `DELETE`. For realtime updates, configure and mount an application realtime transport, register its provider with the same bond registry, and install `MessageRoutes::thread_join_guard()` through `Realtime::on_join_request` for participant-only subscriptions to `thread:{threadId}` rooms. The scaffold exposes the HTTP routes.

Run `mlcl add @molecule/api-resource-forum-thread --inject` in a standalone API or React workspace using SQLite or PostgreSQL. The forum's public reads use `GET /api/forum-threads`, `GET /api/forum-threads/{id}`, and `GET /api/forum-threads/{id}/replies`. The distinct prefix lets the forum coexist with `/api/threads`. Signed-in users can create a thread with `POST /api/forum-threads` and a `title`, `body`, and optional `category_id`. To reply, send a `body` and optional `parent_reply_id` to `POST /api/forum-threads/{id}/replies`. Votes use `POST /api/forum-threads/{id}/vote` or `POST /api/forum-threads/replies/{replyId}/vote` with a `value` of `1` or `-1`.

Authors can edit their own thread with `PUT /api/forum-threads/{id}` and delete it with `DELETE` on that path. Reply authors can delete their replies with `DELETE /api/forum-threads/replies/{replyId}`. Changing a thread's `status` or `is_pinned` requires a moderator. The scaffold grants no moderator privileges by default. Supply an application-owned `ForumModerator` through `ForumRoutes::with_moderator` to authorize moderation.

Run `mlcl add @molecule/api-resource-project --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Signed-in users list their own projects with `GET /api/projects` and create one with `POST /api/projects` using `name` and `projectType`. Supported types are `api`, `app`, `full-stack`, `static`, `status-page`, and `status-page-edge`. Only the owner can read, update, or delete a project with `GET`, `PATCH`, or `DELETE` on `/api/projects/{id}`. A project ID outside the caller's scope returns `403`. Updates merge supplied `settings` and `envVars` keys into the project's existing values.

Run `mlcl add @molecule/api-resource-ai-conversation --inject` for project chat in a standalone API or React workspace using SQLite or PostgreSQL. The scaffold also injects the project resource. Create a project first. Its signed-in owner can send a `message` and optional `model` to `POST /api/projects/{projectId}/chat` and receive server-sent events. `GET` on the same path returns the conversation's `messages` array, and `DELETE` clears the conversation. Use `GET` or `PUT` on `/api/projects/{projectId}/chat/context` to read the full conversation or set its `aiContext`.

Set `MOLECULE_AI_CONVERSATION_PROVIDER` in the API environment to the name of the injected AI provider your application has configured, such as `local`. The scaffold assigns that named bond as the default AI provider for chat. An unknown name prevents startup. If no default provider is configured, the chat stream reports `conversation.error.aiNotConfigured`.

Run `mlcl add @molecule/api-resource-review --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Reviews and ratings are public. List reviews at `GET /api/{resourceType}/{resourceId}/reviews`, read the rating summary at `GET /api/{resourceType}/{resourceId}/reviews/rating`, or read one review at `GET /api/reviews/{reviewId}`. Signed-in users post to `/api/{resourceType}/{resourceId}/reviews` with `title`, `body`, and an integer `rating` from 1 to 5. Only the author can update or delete a review with `PUT` or `DELETE` on `/api/reviews/{reviewId}`. A signed-in user can mark a review helpful with `POST /api/reviews/{reviewId}/helpful` and contributes at most one vote per review.

The scaffold installs the memory rate limiter when an injected resource needs one. Use `mlcl swap @molecule/api-rate-limit-redis --replace @molecule/api-rate-limit-memory` to share limits across API instances. In an app without a limiter, use `mlcl add @molecule/api-rate-limit-redis --inject` to select Redis directly. Set `REDIS_URL` and scope the keys to your application with `MOLECULE_RATE_LIMIT_PREFIX`. The limiter connects on its first decision. `REDIS_RATE_LIMIT_FAIL_MODE` defaults to `closed`, which denies rate-limited requests during an outage. Set it to `open` to admit requests during an outage. In the verification matrix each run uses a unique `rust-` prefix.

Run `mlcl add @molecule/api-streak --inject` for authenticated activity streaks under `/api/streaks`. The routes use the signed-in user and server clock. The default window is 24 hours. An application can supply a `ConfigResolver` for per-user and per-activity windows and freeze allowances.

Run `mlcl add @molecule/api-reputation --inject` for the public, read-only `GET /api/users/{id}/reputation` and `GET /api/users/{id}/badges` routes. A user with no reputation history starts at score and level zero. Application code records events and awards or revokes badges through the typed Rust `Reputation` service.

Run `mlcl add @molecule/api-resource-readings --inject` to let signed-in users submit a single reading with `POST /api/readings` or a batch with `POST /api/readings/bulk`. `GET /api/readings` returns only the caller's readings and supports `sensor_id`, `metric`, `from`, and `to` filters. Set `granularity` to `5min`, `hour`, or `day` for time buckets. The default `raw` returns individual readings. Both reputation and readings install their schemas at startup on SQLite and PostgreSQL.

Run `mlcl add @molecule/api-resource-task --inject` to let signed-in users list and create their tasks at `/api/tasks`. Use `/api/tasks/{id}` to read, update with `PUT`, or delete a task. Submit new positions with `POST /api/tasks/reorder`.

Run `mlcl add @molecule/api-resource-event-type --inject` for an event catalog on SQLite or PostgreSQL. Signed-in users list and create their own event types at `/api/event-types` and read, update with `PUT`, or delete them at `/api/event-types/{id}`. Create an event type with a `name` and lowercase, hyphenated `slug`. Send `null` to clear `description`, `location_value`, `max_per_day`, or `color`.

`GET /api/event-types/by-slug/{slug}` publishes active event types. Append `/availability?date=YYYY-MM-DD` to get a grid of candidate slots. Use `GET /api/event-types/availability/rules` to list your weekly rules and `PUT` on the same path to replace them. Each rule takes `day_of_week` (Sunday is `0`), `start_minute`, `end_minute`, and `timezone`. The grid uses the UTC weekday and minutes since UTC midnight. The rule's `timezone` is stored for display. Each slot lasts `duration_minutes`, and `buffer_before_minutes` and `buffer_after_minutes` both add to the spacing between slot starts. Check candidate slots against your booking records before accepting a booking.

Run `mlcl add @molecule/api-resource-meeting --inject` to let signed-in users list and create their own meetings at `/api/meetings`. Use `/api/meetings/{id}` to read, update with `PUT`, or delete a meeting. A meeting created with `scheduled_at` starts as `scheduled`. Omit it or send `null` to create a `completed` meeting. When `ended_at` is later than `started_at`, the API rounds the elapsed time to the nearest second and stores it as `duration_seconds`.

Use `GET` and `POST` on `/api/meetings/{id}/action-items` to list and create action items. Use `PUT` or `DELETE` on `/api/meetings/{id}/action-items/{itemId}` to update or remove one. Only the meeting owner can manage its action items.

Run `mlcl add @molecule/api-resource-booking --inject` in a standalone API or React workspace backed by SQLite or PostgreSQL. All booking routes require authentication. Create a `pending` booking with `POST /api/bookings` using `resourceType`, `resourceId`, `startTime` in RFC 3339 format, and `duration` in minutes. `GET /api/bookings` lists the caller's bookings and `GET /api/bookings/{id}` reads one. Only the booking owner can change it.

Use `POST /api/bookings/{id}/confirm` to confirm a pending booking and `POST /api/bookings/{id}/complete` to complete a confirmed one. Use `POST /api/bookings/{id}/cancel` or `PUT /api/bookings/{id}/reschedule` on pending or confirmed bookings. Creating or rescheduling an overlapping booking for the same resource returns `409`.

Check availability with `GET /api/bookings/availability/{resourceType}/{resourceId}?date=YYYY-MM-DD&duration=30`. URL-encode the resource type and ID as individual path segments. The API returns slots with hourly start times from `08:00` through `19:00` UTC. Each slot lasts the requested number of minutes, defaulting to 60.

Run `mlcl add @molecule/api-resource-room-type --inject` in a standalone API or React workspace backed by SQLite or PostgreSQL. `GET /api/room-types` and `GET /api/room-types/{id}` are public. The list sorts by capacity in descending order and accepts `propertyId`, `activeOnly=true`, `minCapacity`, `page`, and `limit`. By default it returns 20 entries per page.

Set `MOLECULE_ROOM_TYPE_ADMIN_USER_IDS` in the API environment to a comma-separated list of trusted user UUIDs, then restart the API. The scaffold grants the listed accounts `manage` permission on `roomType`. Signed-in operators with that permission can create entries with `POST /api/room-types` and update or delete them with `PATCH` or `DELETE` on `/api/room-types/{id}`. Create an entry with `propertyId`, `name`, `capacity`, `baseRateCents`, `currency`, and `totalUnits`. To mark an entry unbookable, send `active: false` in a `PATCH` request.

Run `mlcl add @molecule/api-resource-property --inject` to add the property catalog to a standalone API or React workspace backed by SQLite or PostgreSQL. Create a property with `POST /api/properties` using `name`, `addressLine1`, `city`, and `countryCode`. It starts as a draft. Its owner can publish it with `PATCH /api/properties/{id}` and `status: "active"`. Public `GET /api/properties` lists active properties, and `GET /api/properties/{id}` lets owners read their drafts.

Use `GET` and `POST` on `/api/properties/{id}/units`, `/api/properties/{id}/photos`, and `/api/properties/{id}/amenities` to list or add child records. Owners control writes and can soft-delete the property with `DELETE /api/properties/{id}`. Changes to the unit list update the property's unit count in the same transaction.

Run `mlcl add @molecule/api-resource-payment-method --inject` to mount saved-card routes for signed-in users on SQLite or PostgreSQL. List saved methods with `GET /api/me/payment-methods`, select the default with `PUT /api/me/payment-methods/{id}/default`, or remove a method with `DELETE /api/me/payment-methods/{id}`.

`POST /api/me/payment-methods/setup-intent` needs a payments provider named `stripe`. Add it with `mlcl add @molecule/api-payments-stripe --inject` and configure `STRIPE_SECRET_KEY` in the API environment. The setup endpoint returns `503` until the provider is configured. After your application verifies a provider confirmation and its account, pass the verified method to `PaymentMethodStore::attach` to save its display fields.

Run `mlcl add @molecule/api-resource-workspace --inject` for workspaces and membership on SQLite or PostgreSQL. Create a workspace with `POST /api/workspaces` and a `name`. The creator becomes its first owner. Signed-in members can list their workspaces and read the member list at `GET /api/workspaces/{id}/members`. Admins can update the workspace and manage members up to their own role. Only an owner can delete a workspace. Removing or demoting its last owner returns `409`.

Admins and owners can create an invitation with `POST /api/workspaces/{id}/invites` using an `email` and optional `role`, which defaults to `member`. They can list pending invitations at the same path with `GET` and revoke one with `DELETE /api/workspaces/{id}/invites/{inviteId}`. These operations are limited to roles at or below the caller's own. To join, the invitee signs in with the invited address and sends the returned `token` to `POST /api/workspaces/invites/accept`. A token expires after seven days and can be used once.

Run `mlcl add @molecule/api-resource-invoice --inject` for invoices scoped to the signed-in account in standalone and React projects with SQLite or PostgreSQL. Create a draft with `POST /api/invoices` using `client_id` and an `items` array. Each line item needs a `description`, `quantity`, and `unit_price`. Use `GET /api/invoices` to list invoices and `GET`, `PUT`, or `DELETE` on `/api/invoices/{id}` to manage one. To record a payment already received through your application, send its `amount` in the invoice's currency to `POST /api/invoices/{id}/payment`. The invoice store calculates tax and updates the paid balance and invoice status in the database.

Run `mlcl add @molecule/api-resource-activity-feed --inject` for activity feeds on SQLite or PostgreSQL. Log an activity with `POST /api/activities` using `action`, `resourceType`, and `resourceId`. The API records the signed-in account as the actor. Every signed-in user can read the shared feed at `GET /api/activities/feed` and resource timelines at `GET /api/activities/{resourceType}/{resourceId}`, including any attached `metadata`. Each account has its own seen marker. Send an activity ID as `upToId` to `POST /api/activities/seen` and read the account's count with `GET /api/activities/unseen`.

Run `mlcl add @molecule/api-resource-medication --inject` to let signed-in users list and create their medication records at `/api/medications`. Use `/api/medications/{id}` to read, update with `PUT`, or delete a record. Use `GET` and `POST` on `/api/medications/{id}/logs` to list and record doses. The `GET /api/medications/adherence` endpoint summarizes adherence for an optional `from` and `to` date range. Both resources install their schemas at startup on SQLite and PostgreSQL.

Run `mlcl add @molecule/api-resource-journal-entry --inject` to let signed-in users list and create entries at `/api/journal/entries`. Use `/api/journal/entries/{id}` to read, update with `PUT`, or delete an entry. Use `GET /api/journal/streak` for the current writing streak and `GET /api/journal/export/{format}` to download entries as `json`, `csv`, or `txt`. All routes are scoped to the signed-in owner. The resource installs its schema at startup on SQLite and PostgreSQL. The scaffold stores entry bodies in plaintext by default. Register an encryption provider to encrypt entry bodies at rest.

Run `mlcl add @molecule/api-resource-course --inject` in a standalone API or React workspace using SQLite or PostgreSQL. The scaffold initializes `Courses` as a service for managing courses, modules, module items, and enrollments. Define HTTP routes in your application, extract `Extension<Arc<Courses>>` in your handlers, and use the service's staff and active enrollment checks to authorize access.

Run `mlcl add @molecule/api-resource-grade --inject` for grades on SQLite or PostgreSQL. Signed-in users can list their own grades at `GET /api/grades` and read individual grades at `GET /api/grades/{id}`. The same owner scope applies to `GET /api/enrollments/{enrollmentId}/grade-average`, `GET /api/users/{userId}/gpa`, and `GET /api/users/{userId}/transcript`.

Set `MOLECULE_GRADE_ADMIN_USER_IDS` to a comma-separated list of trusted user UUIDs and restart the API. The scaffold grants those accounts `grade:manage`. Grade admins can read across accounts and manage records with `POST /api/grades` and `PATCH` or `DELETE` on `/api/grades/{id}`.

Run `mlcl add @molecule/api-resource-version-history --inject` for append-only snapshots on SQLite or PostgreSQL. Signed-in users list versions with `GET /api/{resourceType}/{resourceId}/versions` and append a `snapshot` with `POST` on the same path. Append `/count` to count versions or `/{version}` to read by version number. Read by UUID with `GET /api/versions/{versionId}` and compare two snapshots for the same resource with `GET /api/versions/{fromVersionId}/diff/{toVersionId}`. `POST /api/versions/{versionId}/restore` appends a new version with the selected snapshot.

For each versioned resource type, register a `VersionOwnershipResolver` under `molecule_api_version_history::OWNER_RESOLVER` with `bonds.bond_named`. Use the exact `resourceType` as the bond name. The scaffold returns `404` when the named resolver is missing or ownership cannot be established.

Run `mlcl add @molecule/api-trash --inject` for trash snapshots on SQLite or PostgreSQL. Send a `snapshot` and optional `reason` and `ttlMs` to `POST /api/{resourceType}/{resourceId}/trash`. `GET /api/trash`, `GET /api/trash/count`, and `GET /api/trash/{trashId}` let signed-in users list, count, or read their own trash records. Owners restore or purge records with `POST /api/trash/{trashId}/restore` or `POST /api/trash/{trashId}/purge`.

Register a `RestoreCallback` under `molecule_api_trash::RESTORE_CALLBACK` with `bonds.bond_named`, using the exact `resourceType` as the bond name. The callback authorizes and recreates the original resource using the supplied transaction-backed `DataStore`. The API records the restore in the same transaction. Restoring an active trash record without a callback returns `501`.

Run `mlcl add @molecule/api-resource-template --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Signed-in users list templates with `GET /api/resource-templates` and create one at the same path with `POST`, using `resourceType`, `slug`, `name`, and `snapshot`. Templates are private to their creators by default. Set `isPublic: true` to let other signed-in users read and instantiate a template. Use `GET` on `/api/resource-templates/{id}` to read it. Only the creator can update or delete it with `PATCH` or `DELETE`.

Send a `variables` object to `POST /api/resource-templates/{id}/instantiate` to fill `{{variable}}` placeholders in the snapshot's strings. Supplied values override declared defaults. The response includes the expanded `payload`, `resolvedVariables`, and `missingVariables`. Expansion is bounded by payload size and nesting depth.

Run `mlcl add @molecule/api-resource-wiki-page --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Provision spaces through trusted application code by creating `wiki_spaces` records with an `id`, `owner_id`, `name`, and unique `slug`. All page routes require sign-in. A private space is readable only by its owner. Setting `is_public` to `true` makes its pages readable by any signed-in user, including unpublished pages. Only a space's owner can write its pages.

Create a page with `POST /api/pages` using `space_id` and `title`. List pages with `GET /api/pages?space_id={spaceId}`. Use `parent_id` to filter by parent and `is_published=true` to list published pages. Read a page with `GET /api/pages/{id}` or `GET /api/pages/by-slug/{spaceId}/{slug}`. The `GET /api/pages/{id}/breadcrumbs` response includes up to ten entries with `id`, `slug`, and `title`. Update or delete a page with `PUT` or `DELETE` on `/api/pages/{id}`.

Run `mlcl add @molecule/api-resource-share --inject` in a standalone API or React workspace using SQLite or PostgreSQL. The scaffold mounts `ShareRoutes::router()`. Signed-in users can check their effective role with `GET /api/resource-shares/{resourceType}/{resourceId}/role`, which returns `{"role":null}` when no active grant applies. The authenticated lists at `GET /api/resource-shares/{resourceType}/{resourceId}` and `GET /api/resource-share-links/{resourceType}/{resourceId}` return `403` until your application authorizes resource administration.

Anyone with the slug for an active link can resolve its metadata, including `resourceType`, `resourceId`, and `role`, at `GET /api/resource-share-links/resolve/{slug}`. This endpoint is rate-limited and sends `Cache-Control: no-store`. Missing, expired, or revoked links return `404`. Apply your application's authorization rules when serving the target resource.

To enable share and link writes, pass your application's `ShareAccessPolicy` through `ShareRoutes::with_access_policy` and explicitly mount `ShareRoutes::management_router()` under `/api`. The policy determines who can administer each resource and can provide trusted team memberships for role lookup. The scaffold grants no sharing permissions by default.

Run `mlcl add @molecule/api-resource-device-auth-token --inject` in a standalone API or React workspace using SQLite or PostgreSQL. The scaffold initializes the `DeviceTokens` service for trusted application provisioning. It supports issuing, verifying, rotating, and revoking tokens. It stores token hashes and returns plaintext on issuance or rotation for delivery to the device. Define any provisioning routes and device authorization in your application and extract `Extension<DeviceTokens>` in handlers that need the service.

Run `mlcl add @molecule/api-resource-firmware --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Signed-in users list and create their own firmware artifacts with `GET` and `POST` on `/api/firmware`. A new draft needs `version` and `device_type`. Read or update an artifact with `GET` or `PUT` on `/api/firmware/{id}`, and publish it with `POST /api/firmware/{id}/publish`.

Start a rollout with `POST /api/firmware/rollouts` using a published `firmware_id` and owned `device_ids` or an owned `fleet_id`. Provision `iot_devices` and `device_commands` through your application's IoT migrations before starting rollouts. Fleet targeting also requires `fleets` and `fleet_memberships`. The signed-in owner lists rollouts with `GET /api/firmware/rollouts/list`.

Devices report progress with `POST /api/firmware/rollouts/{rolloutId}/devices/{deviceId}/status` using a `status` and optional `error_message`. The scaffold rejects device reports by default. To enable them, supply a `DeviceAuthorization` implementation to `FirmwareRoutes::new` that verifies device credentials and resolves the device and owner IDs from trusted application records. The report must match the authenticated device and an assigned task.

Run `mlcl add @molecule/api-resource-status-page --inject` to publish a status page API backed by SQLite or PostgreSQL. The public `GET` routes expose the summary at `/api/status`, the service list and details at `/api/status/services` and `/api/status/services/{id}`, incident history at `/api/status/incidents`, and uptime at `/api/status/uptime`.

Status writes require a signed-in user with `manage` permission on `status` (`status:manage`). Operators can create services and incidents with `POST`, update them with `PATCH` on their ID routes, and delete services with `DELETE /api/status/services/{id}`.

Set `MOLECULE_STATUS_ADMIN_USER_IDS` in the API environment to a comma-separated list of trusted user UUIDs, then restart the API. The scaffold grants those accounts only the status management permission. An unset or blank list denies all writes, and invalid entries prevent startup. The configured database is the only backing service required.

Run `mlcl add @molecule/api-resource-tag --inject` for the public taxonomy at `/api/tags`. Public `GET` routes include `/api/tags/popular`, `/api/tags/{id}`, and `/api/tags/{slug}/resources`. To let operators create, update, and delete taxonomy entries, set `MOLECULE_TAG_ADMIN_USER_IDS` to a comma-separated list of trusted user UUIDs, then restart the API. The scaffold grants these accounts `manage` permission on `tag`. An unset or blank list denies taxonomy writes.

Signed-in users attach tags with `POST /api/{resource_type}/{resource_id}/tags` and detach them with `DELETE /api/{resource_type}/{resource_id}/tags/{tag_id}`. Association writes return `404` until the application registers a `TagOwnership` resolver under `molecule_api_tag::OWNERSHIP`, named for the corresponding `resource_type`. The resolver checks whether the signed-in user may modify the parent resource. Register resolvers for host-owned resources whose associations are intended for public discovery through `/api/tags/{slug}/resources`.

Run `mlcl add @molecule/api-qr-code --inject` to mount `GET /api/qr/{value}`. URL-encode the value as a single path segment. The endpoint defaults to PNG and also accepts `format=svg` and `format=dataUrl`. The scaffold limits the requested size to 1,024 pixels and uses the published encoder's byte format. For UTF-8 QR content, mount an explicitly configured `molecule_api_qr_code::Handler`.

Run `mlcl add @molecule/api-video-render --inject` to submit video timelines to `POST /api/render/video` and check or cancel owned jobs at `GET /api/render/jobs/{id}` and `DELETE /api/render/jobs/{id}`. Add local inputs under `video-media`. The worker writes completed files under `video-output`. Set `MOLECULE_VIDEO_MEDIA_ROOT` and `MOLECULE_VIDEO_OUTPUT_DIR` to use existing directories. Set `FFMPEG_PATH` to an absolute executable path if it differs from `/usr/bin/ffmpeg`. The generated API runs the queue worker in the same process as its memory job store.

Run `mlcl add @molecule/api-audio-render --inject` to submit an audio `session` and optional `options` to `POST /api/render/audio`. The two renderers share the job status and cancel routes. Only the signed-in user who submitted an audio job can read or cancel it. Place local inputs under `audio-media` and use paths relative to that directory in `audioUrl`. The FFmpeg worker writes WAV, MP3, or FLAC files to `audio-output`. Set `MOLECULE_AUDIO_MEDIA_ROOT` and `MOLECULE_AUDIO_OUTPUT_DIR` to use existing directories. The generated API keeps audio queue and job state in its process.

Run `mlcl add @molecule/api-resource-subscriber --inject` to manage subscriptions. Set `MOLECULE_SUBSCRIBER_ADMIN_USER_IDS` to a separate comma-separated list of trusted user UUIDs, then restart the API. Signed-in operators with `manage` permission on `subscriber` can issue a subscription with `POST /api/subscribers`, list subscriptions with `GET /api/subscribers`, and read or delete individual subscriptions at `/api/subscribers/{id}`. An unset or blank list denies operator access.

The creation response is the only response that returns `confirmToken` and `unsubscribeToken`, and it uses `Cache-Control: no-store`. Use the tokens in the public `GET /api/subscribers/confirm/{token}` and `POST /api/subscribers/unsubscribe/{token}` routes. Rust stores SHA-256 digests for new tokens and continues to honor previously issued legacy tokens. Delivery belongs to the trusted application, which can use the returned tokens to build its confirmation and unsubscribe links.

Run `mlcl add @molecule/api-resource-product --inject` for the public product catalog. `GET /api/products` supports `page`, `perPage`, and an optional `status` filter. Use `GET /api/products/{id}` for product details and `GET /api/products/{id}/variants` to list variants. Express `price` as an integer in the smallest unit of the currency. A USD price of 19.99 is `1999`.

Set `MOLECULE_PRODUCT_ADMIN_USER_IDS` to a comma-separated list of trusted user UUIDs, then restart the API. The scaffold grants those accounts `manage` permission on `product`. Only signed-in operators with that permission can create products with `POST /api/products`, update or soft-delete them with `PATCH` or `DELETE` on `/api/products/{id}`, or create variants with `POST /api/products/{id}/variants`. Soft-deleted products disappear from the public list, and requests for their details or variants return `404`.

Run `mlcl add @molecule/api-resource-cart --inject` for carts scoped to signed-in users on SQLite or PostgreSQL. Read or clear the cart with `GET` or `DELETE` on `/api/cart`. Add an item with `POST /api/cart/items` using `productId`, `name`, `price`, and `quantity`. The cart uses `price` as a decimal display amount such as `19.99`. Use `PUT` or `DELETE` on `/api/cart/items/{itemId}` to change the quantity or remove an item, and `GET /api/cart/summary` for totals.

Apply an active coupon by sending its `code` to `POST /api/cart/coupon`. Use `DELETE` on the same path to remove it. The scaffold uses its memory rate limiter for coupon application by default and uses Redis when the Redis limiter is injected.

Run `mlcl add @molecule/api-resource-inventory --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Signed-in users can read stock with `GET /api/inventory/{productId}`, list low-stock alerts at `GET /api/inventory/alerts`, and read stock movements at `GET /api/inventory/{productId}/movements`. To reserve stock, send `quantity` and `orderId` to `POST /api/inventory/{productId}/reserve`. Use the `variantId` query parameter to read or reserve variant stock. Reservation owners and inventory admins can release a reservation with `DELETE /api/inventory/reservations/{reservationId}` or confirm it with `POST /api/inventory/reservations/{reservationId}/confirm`.

Set `MOLECULE_INVENTORY_ADMIN_USER_IDS` to a comma-separated list of trusted user UUIDs and restart the API. The scaffold grants those accounts `inventory:manage`. Inventory admins can adjust stock with `PUT /api/inventory/{productId}` or submit a batch to `POST /api/inventory/bulk`. An adjustment takes a `quantity` and a `type` of `add`, `remove`, or `set`.

Run `mlcl add @molecule/api-resource-order --inject` in a standalone API or React workspace using SQLite or PostgreSQL. Create a `pending` draft with `POST /api/orders` and an `items` array. Each item includes `productId`, `name`, `price`, and `quantity`. The scaffold also injects the product catalog. The API prices each item from the catalog's stored product price or matching variant override. Buyers can list their orders at `GET /api/orders`, read details and history at `GET /api/orders/{id}` and `GET /api/orders/{id}/history`, and cancel their own pending orders with `POST /api/orders/{id}/cancel`.

Merchant actions are denied by default. To authorize merchants, supply your application's `MerchantAuthorization` through `OrderRoutes::with_merchant_authorization`. The policy governs `PUT /api/orders/{id}/status`, `POST /api/orders/{id}/refund`, and cancellations after an order leaves `pending`. These routes record order changes. Charge or refund payments through your application's payment provider.

Run `mlcl add @molecule/api-resource-ai-models --inject` for the authenticated `/api/ai/models` catalog. The catalog lists selectable models from the injected providers and serves the current pricing metadata.

| Package to inject            | Configuration                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `@molecule/api-ai-alibaba`   | `DASHSCOPE_API_KEY` or `ALIBABA_API_KEY`                                                |
| `@molecule/api-ai-anthropic` | `ANTHROPIC_API_KEY`                                                                     |
| `@molecule/api-ai-deepseek`  | `DEEPSEEK_API_KEY`                                                                      |
| `@molecule/api-ai-google`    | `GOOGLE_AI_API_KEY`                                                                     |
| `@molecule/api-ai-local`     | `LOCAL_AI_BASE_URL` or `OLLAMA_BASE_URL`, `LOCAL_AI_MODEL`, optional `LOCAL_AI_API_KEY` |
| `@molecule/api-ai-minimax`   | `MINIMAX_API_KEY`                                                                       |
| `@molecule/api-ai-moonshot`  | `MOONSHOT_API_KEY`                                                                      |
| `@molecule/api-ai-openai`    | `OPENAI_API_KEY`                                                                        |
| `@molecule/api-ai-xai`       | `XAI_API_KEY`                                                                           |
| `@molecule/api-ai-zhipu`     | `ZHIPU_API_KEY`                                                                         |

The local provider accepts OpenAI-compatible inference servers such as Ollama. Select its `local` bond and configure your server's model name when making requests.

Run `mlcl add @molecule/api-billing-routes --inject` for public pricing and signed-in billing status, checkout, cancellation, and customer portal routes. This installs payment records and user payment verification. The default catalog contains a free tier. Set `MOLECULE_BILLING_TIERS_JSON` to an ordered JSON array to define paid tiers with `id`, `name`, `features`, `priceMonthly` or `priceYearly` in minor units, and `stripePriceId`.

Inject `@molecule/api-payments-stripe` to enable Stripe checkout and enter `STRIPE_SECRET_KEY` and `APP_ORIGIN` in the API environment. The billing routes expose checkout prices when a payment provider is configured. The return page can verify the purchase through `/api/users/{id}/verify-payment/stripe` using its `subscriptionId`.

Set `STRIPE_WEBHOOK_SECRET` to the signing secret for `POST /api/users/payment-notification/stripe`. Verified subscription events update the matching payment and invalidate the user's cached entitlement after the database transaction commits.

Run `mlcl add @molecule/api-payments-apple --inject` or `mlcl add @molecule/api-payments-google --inject` to add mobile receipt verification to the payment resource. The API registers each named provider when its credentials are configured. The generated app starts with credentials unset, and verification requests for an unconfigured provider return `503`.

- Apple uses `APPLE_SHARED_SECRET`. Set `APPLE_IAP_BUNDLE_ID` to check the receipt's bundle and verify signed App Store Server Notifications V2. Existing projects can continue using `APPLE_BUNDLE_ID`. Set `APPLE_ALLOW_SANDBOX_RECEIPTS=true` only in a sandbox environment.
- Google Play uses the service account JSON in `GOOGLE_API_SERVICE_KEY_OBJECT` and the app's package name in `GOOGLE_PLAY_PACKAGE_NAME`.

Signed-in users submit `receipt` and `planKey` in the JSON body of `POST /api/users/{id}/verify-payment/{apple|google}` for their own account. The plan must use the matching `apple` or `google` platform and identify the platform product the receipt is expected to contain. On SQLite and PostgreSQL, the API claims the verified transaction and applies the plan in one database transaction. The first claim binds the provider transaction to that account, and a replay from another account returns `403`.

For App Store notifications, configure `POST /api/users/payment-notification/apple` and set `PAYMENT_NOTIFICATION_SECRET`. The API checks the shared secret supplied in `X-Payment-Notification-Secret` or in the configured callback's `secret` query parameter, then verifies the signed Apple envelope and transaction before applying any update.

Google Play publishes notifications to `POST /api/users/payment-notification/google` using the same shared-secret settings. The Rust provider rechecks purchases and refunds with Android Publisher. An already verified subscription remains attached to its original account when Google assigns a new order number at renewal.

In live checks, Google issued an OAuth token for the Android Publisher scope and the subscription catalog read passed. An individual synthetic purchase lookup returned HTTP `401`. The Apple sandbox returned `21002` for a malformed synthetic receipt. Acceptance of a real purchase remains unverified for Apple and Google Play.

`mlcl check` runs Cargo type checking, Clippy, and the build in sequence so they can share Cargo’s build cache. Cargo steps have up to ten minutes each within the 15-minute check budget. Add `--steps unit` to run the generated readiness test. From a mixed workspace, the CLI discovers both the Rust API and the React app. The generated `Cargo.toml` pins a Git revision of the Molecule Rust workspace while its crates are in preview. An initial build needs access to GitHub and crates.io.

## Realtime rooms

Run `mlcl add @molecule/api-realtime-ws --inject` to mount the WebSocket transport at `/api/realtime`. The React scaffold forwards the upgrade through its Vite proxy. Register authorization with `Realtime::on_join_request` for private rooms. Set `MOLECULE_REALTIME_PUBLIC_ROOMS=1` to let clients join public rooms without a guard.

## Filesystem uploads

Run `mlcl add @molecule/api-uploads-filesystem --inject` to bond filesystem storage and the Axum multipart parser. Set `FILE_UPLOAD_PATH` to a writable private directory. The default is `uploads` under the API's working directory. A new storage directory excludes its contents from Git. The scaffold sets a 10 MiB limit per uploaded file.

Mount `receive_uploads` on a route protected by authentication. Store each returned file ID with its owner. Check ownership before opening the stored stream and serving it with `send_upload`.

## Secrets providers

Run `mlcl add @molecule/api-secrets-env --inject` to read secrets from the application configuration and the API's `.env` file. Resolve secret values through the `SECRETS` bond with `molecule_api::secrets::get` or `get_required`.

Use `mlcl swap @molecule/api-secrets-doppler --replace @molecule/api-secrets-env` to select Doppler. Set `DOPPLER_TOKEN` in the API environment. Use `DOPPLER_PROJECT` and `DOPPLER_CONFIG` when the token needs an explicit project and config. The generated Doppler provider returns vault errors to its caller.

Use `mlcl swap @molecule/api-secrets-molecule --replace @molecule/api-secrets-doppler` to select the Molecule vault. Set `MOLECULE_VAULT_TOKEN` and `MOLECULE_APP_ID` in the API environment. `MOLECULE_VAULT_URL` can override the standard endpoint. The generated API resolves both vaults from scoped application settings at startup and reads their values when the application requests a secret.

## Database audit log

Run `mlcl add @molecule/api-audit-database --inject` to use the application's database for the audit log. Startup creates the `audit_log` table and bonds the `AUDIT` provider. Resolve it with `bonds.require(molecule_api::audit::AUDIT)?` and call `log`, `query`, or `export`. Keep credentials out of event details.

Run `mlcl add @molecule/api-audit-file --inject` to use local NDJSON files in an app without audit storage. Use `mlcl swap @molecule/api-audit-file --replace @molecule/api-audit-database` to select file storage for an existing scaffold. Set `MOLECULE_AUDIT_FILE_DIR` to a private writable directory. The scaffold creates the directory during startup and defaults to `audit-logs` under the API's working directory.

## Exchange rates

Run `mlcl add @molecule/api-fx-rates-ecb --inject` to use the European Central Bank's keyless reference rates. The Rust API bonds `FX_RATES` during startup. Resolve it with `bonds.require(molecule_api::fx_rates::FX_RATES)?` to read the latest available or historical EUR-pivoted snapshot. Set `ECB_FX_BASE_URL` to use a compatible feed endpoint.

Run `mlcl swap @molecule/api-fx-rates-openexchange --replace @molecule/api-fx-rates-ecb` to use Open Exchange Rates. Set `OPENEXCHANGE_APP_ID` before restarting the API. The same `FX_RATES` bond provides USD-pivoted snapshots, and `OPENEXCHANGE_FX_BASE_URL` can point to a compatible endpoint.

## Cache providers

Run `mlcl add @molecule/api-cache-memory --inject` to equip a new Rust project with a process-local cache. Application code resolves the selected provider through `bonds.require(molecule_api::cache::CACHE)?`.

To switch from Memory to Memcached, run `mlcl swap @molecule/api-cache-memcached --replace @molecule/api-cache-memory`. To switch from Memcached to Redis, run `mlcl swap @molecule/api-cache-redis --replace @molecule/api-cache-memcached`. Restart the API to use the selected provider.

Set `REDIS_URL` or configure Redis with `REDIS_HOST`, `REDIS_PORT`, and `REDIS_PASSWORD`. Redis defaults to `localhost:6379`. For Memcached, set `MEMCACHED_SERVERS` to a comma-separated list of `host:port` entries or use `MEMCACHED_HOST` and `MEMCACHED_PORT`. Memcached defaults to `localhost:11211`. The generated API adds a noncritical `cache` check to `/health/ready` for the selected provider and closes the cache during shutdown.

Set `MOLECULE_CACHE_PREFIX` to isolate a shared cache. It defaults to the Rust package name and accepts 1–64 ASCII letters, digits, hyphens, underscores, and periods. Set `MOLECULE_CACHE_LAYOUT=typescript` to share entries with a TypeScript bond using `<prefix>:cache:` as its key prefix. For a Memcached cluster, configure the same `host:port` entries in both runtimes and use the TypeScript provider’s default Ketama settings. The default `native` layout also supports multiple Memcached servers.

### Queues

Use `mlcl add @molecule/api-queue-memory --inject` to bond an in-process queue through `molecule_api::queue::QueueClient`. Use `mlcl swap @molecule/api-queue-redis --replace @molecule/api-queue-memory` to choose Redis. The same command accepts `@molecule/api-queue-rabbitmq` or `@molecule/api-queue-sqs` as the replacement. Restart the API after switching the provider.

Configure Redis with `REDIS_URL` or `REDIS_HOST`, `REDIS_PORT`, and `REDIS_PASSWORD`. `MOLECULE_QUEUE_PREFIX` defaults to the Rust package name. Use a common prefix for Rust workers that exchange messages and a distinct prefix for each application that shares Redis. RabbitMQ uses `RABBITMQ_URL` or the separate `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD`, and `RABBITMQ_VHOST` settings. The API reports a queue readiness check and closes the provider during shutdown.

SQS uses the AWS SDK credential chain and `AWS_REGION`, which defaults to `us-east-1`. Set `MOLECULE_SQS_QUEUE_PREFIX` to restrict the application to its queue namespace. Queue lookup uses existing queues, and `QueueClient::create_queue` provisions a queue explicitly. Set `SQS_ENDPOINT` for a local SQS-compatible service. The generated project requires Rust 1.95 or later.

The Rust scaffold verifier checks queue creation, delivery, acknowledgment, and removal with scoped fixture names. Set `MOLECULE_TEST_REDIS_URL` and `MOLECULE_TEST_RABBITMQ_URL` to loopback services to include the broker swaps. The SQS check uses a loopback protocol fixture and a dedicated `codex-test-rust-*` queue name.

### Scheduled jobs

Use `mlcl add @molecule/api-cron-node-cron --inject` to bond the native Tokio scheduler. Application code schedules through `molecule_api::cron::CronClient`. Set `MOLECULE_CRON_TIMEZONE` to an IANA time zone to override the host default. Jobs are in-process and must be registered again on startup. The application closes the scheduler during shutdown.

## Email providers

Run `mlcl add @molecule/api-emails-mailgun --inject` and set `MAILGUN_API_KEY` and `MAILGUN_DOMAIN`. To switch to SendGrid, set `SENDGRID_API_KEY` and run `mlcl swap @molecule/api-emails-sendgrid --replace @molecule/api-emails-mailgun`. Restart the API after configuring either provider. Startup requires the selected provider's credentials, and application code uses the `molecule_api::email::EMAILS` bond to send messages.

### Analytics

Run `mlcl add @molecule/api-analytics-mixpanel --inject` and set `MIXPANEL_TOKEN`. Switch to PostHog with `mlcl swap @molecule/api-analytics-posthog --replace @molecule/api-analytics-mixpanel` and set `POSTHOG_API_KEY`. Axiom uses `@molecule/api-analytics-axiom` with `AXIOM_TOKEN` and `AXIOM_DATASET`. Restart the API after a provider change. Application code uses the `molecule_api::analytics::ANALYTICS` bond, and the scaffold drains PostHog and Axiom during graceful shutdown.

### Uptime

Run `mlcl add @molecule/api-uptime-fetch --inject` for in-process HTTP probes to verified public addresses. Application code calls `probe` through `bonds.require(molecule_api::uptime::UPTIME)?`.

To use hosted probes, set `MOLECULE_API_KEY` with the `broker:uptime` or `broker` scope and run `mlcl swap @molecule/api-uptime-molecule --replace @molecule/api-uptime-fetch`. Set `MOLECULE_SERVICES_URL` when using a private Molecule gateway. Restart the API after changing the provider.

### Outbound webhooks

Run `mlcl add @molecule/api-webhook-http --inject` for signed HTTP delivery. Application code resolves `molecule_api::webhook::WEBHOOK` through the registry and manages registrations within the application's own authorization policy. By default, deliveries connect to verified public addresses and decline redirects.

Run `mlcl swap @molecule/api-webhook-queue --replace @molecule/api-webhook-http` and restart the API to use in-process delivery workers and capped retry backoff. Dispatch returns a `202` acceptance receipt. Poll the delivery log with the returned ID to see the final result. The queue and its delivery history are held in memory for the lifetime of the process.

## Optical character recognition

Run `mlcl add @molecule/api-ocr-tesseract --inject` to recognize images locally. Install Tesseract and the required traineddata on the backend host. The defaults use `tesseract` on the executable path with English traineddata. Set `TESSERACT_PATH`, `TESSDATA_PREFIX`, or `TESSERACT_LANGUAGE` to override them. Application code resolves the provider through `bonds.require(molecule_api::ocr::OCR)?` and calls `recognize` or `recognize_with_details`.

Use `mlcl swap @molecule/api-ocr-textract --replace @molecule/api-ocr-tesseract` to switch to Amazon Textract. Textract uses the AWS default credential chain and reads `AWS_TEXTRACT_REGION` before `AWS_REGION`. Hosted OCR (`@molecule/api-ocr-molecule`) uses `MOLECULE_API_KEY` with the `broker:ocr` or `broker` scope and supports `MOLECULE_SERVICES_URL`.

LLM OCR (`@molecule/api-ocr-llm`) requires an injected vision-capable AI bond. TeleOCR (`@molecule/api-ocr-teleocr`) requires an injected AI bond for the self-hosted model server. Set `MOLECULE_OCR_AI_PROVIDER` to the selected AI provider name when several are injected. Use `MOLECULE_OCR_MODEL` for LLM OCR or `TELEOCR_MODEL` for TeleOCR to override their model selection. Restart the API after changing a provider.

## Search providers

Run `mlcl add @molecule/api-search-sqlite --inject` on a SQLite backend for FTS5 search. Run `mlcl add @molecule/api-search-postgres --inject` on a PostgreSQL backend for native full-text search. Both providers use the application's existing database pool. If you bond analytics, SQLite search failures report the operation and a redacted error classification. When you swap databases, MLCL switches an active native search provider to the corresponding engine. Each database stores its own search indexes.

Run `mlcl add @molecule/api-search-meilisearch --inject` to register Meilisearch. Set `MEILISEARCH_URL` and the optional `MEILISEARCH_API_KEY`. To select Typesense, set `TYPESENSE_URL` and `TYPESENSE_API_KEY`, then run `mlcl swap @molecule/api-search-typesense --replace @molecule/api-search-meilisearch`. Application code resolves either provider through `bonds.require(molecule_api::search::SEARCH)?`. The command selects the provider in the Rust manifest. Reindex documents through the newly selected provider when your application needs them.

The scaffold verifier creates a disposable index through Meilisearch. If `MOLECULE_TEST_TYPESENSE_URL` and `MOLECULE_TEST_TYPESENSE_API_KEY` point to the local Typesense service, it also verifies a provider swap and reads a document through Typesense. Supply `MOLECULE_TEST_MEILISEARCH_API_KEY` when the local Meilisearch instance requires authentication.

## Vector stores

Run `mlcl add @molecule/api-ai-vector-store-memory --inject` to store embeddings in the API process. Application code resolves the selected provider through `bonds.require(molecule_api::vector::VECTOR_STORE)?`. A collection records its embedding dimension and distance metric.

Select Chroma with `mlcl swap @molecule/api-ai-vector-store-chroma --replace @molecule/api-ai-vector-store-memory`. Set `CHROMA_URL` for the server and `CHROMA_API_KEY` when it requires a bearer credential. `CHROMA_TENANT`, `CHROMA_DATABASE`, and `CHROMA_COLLECTION_PREFIX` select its namespace.

On a PostgreSQL backend, `@molecule/api-ai-vector-store-pgvector` shares the application pool and requires a database with pgvector available. Set `PGVECTOR_SCHEMA` or `PGVECTOR_TABLE_PREFIX` to select its tables. Swap the vector store before switching a pgvector-backed app to SQLite.

Pinecone (`@molecule/api-ai-vector-store-pinecone`) requires `PINECONE_API_KEY`. Set `PINECONE_CLOUD`, `PINECONE_REGION`, or `PINECONE_INDEX_PREFIX` when configuring a project. Restart the API after switching providers, then populate its new collections.

## OAuth sign-in

Inject the providers you want and set their credentials in the API environment.

- Google uses `mlcl add @molecule/api-oauth-google --inject`, `OAUTH_GOOGLE_CLIENT_ID`, and `OAUTH_GOOGLE_CLIENT_SECRET`.
- GitHub uses `mlcl add @molecule/api-oauth-github --inject`, `OAUTH_GITHUB_CLIENT_ID`, and `OAUTH_GITHUB_CLIENT_SECRET`.
- GitLab uses `mlcl add @molecule/api-oauth-gitlab --inject`, `OAUTH_GITLAB_CLIENT_ID`, and `OAUTH_GITLAB_CLIENT_SECRET`. Enable the `read_user` scope on the OAuth application.
- Microsoft uses `mlcl add @molecule/api-oauth-microsoft --inject`, `OAUTH_MICROSOFT_CLIENT_ID`, and `OAUTH_MICROSOFT_CLIENT_SECRET`. Set `OAUTH_MICROSOFT_TENANT_ID` to select a tenant. It defaults to `common`.
- Discord uses `mlcl add @molecule/api-oauth-discord --inject`, `OAUTH_DISCORD_CLIENT_ID`, and `OAUTH_DISCORD_CLIENT_SECRET`.
- Facebook uses `mlcl add @molecule/api-oauth-facebook --inject`, `OAUTH_FACEBOOK_CLIENT_ID`, and `OAUTH_FACEBOOK_CLIENT_SECRET`.
- LinkedIn uses `mlcl add @molecule/api-oauth-linkedin --inject`, `OAUTH_LINKEDIN_CLIENT_ID`, and `OAUTH_LINKEDIN_CLIENT_SECRET`. Enable Sign In with LinkedIn using OpenID Connect for the application.
- Slack uses `mlcl add @molecule/api-oauth-slack --inject`, `OAUTH_SLACK_CLIENT_ID`, and `OAUTH_SLACK_CLIENT_SECRET`. Configure the application redirect URLs and enable Public Distribution in Slack.
- X uses `mlcl add @molecule/api-oauth-twitter --inject`, `OAUTH_TWITTER_CLIENT_ID`, and `OAUTH_TWITTER_CLIENT_SECRET`. Enable OAuth 2.0 for a confidential client with `users.read` and `tweet.read`. Email from the X profile remains unverified.

Set `APP_ORIGIN` to the browser-facing HTTPS origin, or an HTTP loopback origin for local development. Register that origin with `/login` appended as the callback URL in the provider's application settings.

Start the browser flow with `GET /api/users/oauth/{provider}?redirect_to=/login`, using the selected provider name such as `google`, `gitlab`, or `twitter`. The API generates the state and S256 PKCE challenge and sets HttpOnly flow cookies that expire after five minutes. From the callback page, send the provider name as `server`, alongside the returned `code` and `state`, to `POST /api/users/log-in/oauth`. Accounts with two-factor authentication enabled use email and password sign-in.

## Verification

The scaffold matrix exercises `create`, `add --inject`, `swap`, `check`, and account routes using the published Molecule client. Standalone and React projects exercise the injected AI model catalog, billing, addresses, bookmarks, comments, notifications, notification preferences, follows, reactions, streaks, and feature flags. On SQLite and PostgreSQL, the matrix also checks public reputation and badge reads, plus authenticated single and bulk ingestion and raw and aggregated readings queries.

The `--scaffold` HTTP preflight signs in with the published Molecule client. It checks draft visibility and article publication, creator-scoped thread messaging and unread status, and per-user cart totals on SQLite and PostgreSQL in both project types. It exercises attachments on a published article and checks that comment and reaction writes to an unconfigured parent type return `404`.

On both databases, the scaffold verifier exercises task CRUD and reordering and medication CRUD, dose logs, and adherence. It also checks journal entry CRUD, streaks, and exports over authenticated HTTP. The status page probe checks public reads and verifies that writes from anonymous and unprivileged users are rejected. Set `MOLECULE_TEST_POSTGRESQL_URL` to include a disposable PostgreSQL database whose name begins with `rust-`.

Run the scaffold verifier from the root of an `mlcl` source checkout. It tests the complete Google and Slack OAuth flows with synthetic credentials and verifies the other injected providers' authorization redirects. The test endpoints run on loopback.

```sh
node scripts/verify-rust-backend.mjs --scaffold
```

The `--browser` matrix also starts Vite, exercises the full-stack project's root `npm run test:e2e` on SQLite and PostgreSQL, and checks Meilisearch health. Chromium drives signup, reload with an HttpOnly session cookie, renewal of that cookie on a later reload, profile edits, password change, logout, rejection of the old password, and login with the new password. The browser test also exercises injected comment CRUD and Redis rate limiting through the Vite origin. When articles are injected, a published article serves as the comment parent. Configure the disposable PostgreSQL database and set `MOLECULE_TEST_REDIS_URL` and `MOLECULE_TEST_MEILISEARCH_URL` to local services.

Set `MOLECULE_TEST_MEMCACHED_SERVERS` to one or more comma-separated loopback `host:port` entries to include the standalone cache swap checks. The verifier checks a cache round trip and readiness with Memory and live Memcached on SQLite, then live Redis on PostgreSQL. CI supplies Redis and two Memcached containers and runs the cache check with the TypeScript layout.

```sh
npx --no-install playwright install chromium
node scripts/verify-rust-backend.mjs --scaffold --browser
```

Set `MOLECULE_RUST_BROWSER_RECEIPT` to a new file to save the browser version and pass counts. CI uploads this JSON receipt for the `rust-scaffolds` job. From a generated full-stack project, install Chromium once, leave `npm run dev` running, and run `npm run test:e2e` from the project root.

The client probe exercises registration, profile updates, login, devices, refresh, and logout revocation using the `@molecule/app-auth` release pinned by the CLI lockfile. It also checks API key creation, rotation and revocation, TOTP enrollment, and rejection of a reused authenticator code. Run it against a local API with those routes implemented. It creates a unique `rust-` account in the backing database.

```sh
node scripts/verify-rust-backend.mjs http://127.0.0.1:3000/api
```
