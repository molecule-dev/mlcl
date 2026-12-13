#!/usr/bin/env node
/**
 * Serves locally packed NestJS adapter tarballs as an npm registry overlay,
 * redirecting all other package requests transparently to https://registry.npmjs.org.
 *
 * Prints `PORT=<port>` to stdout once bound on 127.0.0.1.
 *
 * Usage:
 *   node scripts/serve-nestjs-packs.mjs /path/to/packs
 */
import { runPackOverlayCli } from './serve-pack-overlay.mjs'

runPackOverlayCli({
  scriptName: 'scripts/serve-nestjs-packs.mjs',
  upstreamEnvVar: 'NESTJS_UPSTREAM_REGISTRY',
})
