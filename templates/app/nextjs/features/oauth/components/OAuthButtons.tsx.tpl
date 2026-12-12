'use client'

import { OAuthButtons as MoleculeOAuthButtons } from '@molecule/app-auth-ui-react'

import { oauthConfig } from '../config.js'

/**
 * Thin wrapper around the shared `OAuthButtons` that injects this
 * app's `oauthConfig`.
 */
export function OAuthButtons() {
  return <MoleculeOAuthButtons oauthConfig={oauthConfig} />
}
