/**
 * Workspace (tenant) scoping: the ONE place that decides which workspace a request acts in.
 *
 * `requireWorkspace` reads the `x-workspace-id` header, checks in the database that the
 * signed-in user is a MEMBER of that workspace, and only then enters a tenant scope with
 * `runWithTenant()`. Every handler behind it reads the workspace from
 * `currentWorkspaceId()` and filters with `inWorkspace()`, never from the header, body or
 * query.
 *
 * The header is attacker-controlled: anyone can send `x-workspace-id: <someone else's>`.
 * The membership lookup is what makes it safe, and it runs on EVERY request, so removing a
 * member cuts their access on their next call.
 *
 * `runWithTenant` is the only import from the concrete bond, kept in this file so swapping
 * the tenancy provider touches nothing else.
 */
import type { NextFunction, Request, Response } from 'express'

import { findOne, type WhereCondition } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import { getTenant } from '@molecule/api-multi-tenancy'
import { runWithTenant } from '@molecule/api-multi-tenancy-schema'

/** The request header the client sends the selected workspace id in. */
export const WORKSPACE_HEADER = 'x-workspace-id'

export type WorkspaceRole = 'owner' | 'member'

export type WorkspaceMemberRow = {
  id: string
  workspace_id: string
  user_id: string
  role: WorkspaceRole
  created_at: string
}

/** Ids are UUIDs: reject other shapes before Postgres turns them into a 500. */
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The caller's membership of a workspace, or null when they are not a member. */
export function findMembership(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceMemberRow | null> {
  return findOne<WorkspaceMemberRow>('workspace_members', [
    { field: 'workspace_id', operator: '=', value: workspaceId },
    { field: 'user_id', operator: '=', value: userId },
  ])
}

export async function requireWorkspace(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = res.locals.session?.userId as string | undefined
  if (!userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  const header = req.headers[WORKSPACE_HEADER]
  const workspaceId = Array.isArray(header) ? header[0] : header
  if (!workspaceId || !UUID_RE.test(workspaceId)) {
    res.status(400).json({
      error: t('workspaces.headerRequired', undefined, {
        defaultValue: 'Choose a workspace first.',
      }),
    })
    return
  }
  const membership = await findMembership(workspaceId, userId)
  if (!membership) {
    // The same answer for "no such workspace" and "not your workspace", so ids cannot be
    // probed for existence.
    res.status(404).json({
      error: t('workspaces.notFound', undefined, { defaultValue: 'Workspace not found.' }),
    })
    return
  }
  res.locals.workspaceRole = membership.role
  // Everything `next()` runs, including every await in the handler, sees this workspace
  // through getTenant(). Concurrent requests each keep their own.
  runWithTenant(workspaceId, () => next())
}

/**
 * The workspace of the current request. Throws when called outside `requireWorkspace`, so
 * a route that forgot the guard fails loudly instead of querying every tenant's rows.
 */
export function currentWorkspaceId(): string {
  const workspaceId = getTenant()
  if (!workspaceId) {
    throw new Error('currentWorkspaceId(): mount requireWorkspace in front of this handler.')
  }
  return workspaceId
}

/** The caller's role in the current workspace (set by `requireWorkspace`). */
export function currentRole(res: Response): WorkspaceRole {
  return res.locals.workspaceRole === 'owner' ? 'owner' : 'member'
}

/**
 * `where` conditions for a tenant-owned table: the current workspace first, then any
 * extra conditions. Use it on EVERY read, update and delete of tenant data, including
 * lookups by id (an id alone is a cross-tenant IDOR).
 */
export function inWorkspace(...conditions: WhereCondition[]): WhereCondition[] {
  return [{ field: 'workspace_id', operator: '=', value: currentWorkspaceId() }, ...conditions]
}
