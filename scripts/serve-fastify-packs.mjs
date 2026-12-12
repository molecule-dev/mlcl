#!/usr/bin/env node
/**
 * Serves locally packed Fastify adapter tarballs as an npm registry overlay,
 * redirecting all other package requests transparently to https://registry.npmjs.org.
 *
 * Prints `PORT=<port>` to stdout once bound on 127.0.0.1.
 *
 * Usage:
 *   node scripts/serve-fastify-packs.mjs /path/to/packs
 */
import { runPackOverlayCli } from './serve-pack-overlay.mjs'

runPackOverlayCli({
  scriptName: 'scripts/serve-fastify-packs.mjs',
  upstreamEnvVar: 'FASTIFY_UPSTREAM_REGISTRY',
})
