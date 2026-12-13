import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { planCheckSteps } from '../check.js'
import { changeJavaBonds, initializeJavaBonds } from '../java-bonds.js'

const tempDirs: string[] = []

async function makeJavaProjectDir(modules: string[] = []): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'mlcl-java-bonds-'))
  tempDirs.push(dir)
  await mkdir(join(dir, 'spring-boot/src/main/resources/dev/molecule'), { recursive: true })
  await writeFile(
    join(dir, 'spring-boot/src/main/resources/dev/molecule/modules.json'),
    JSON.stringify(modules) + '\n',
  )
  return dir
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    await rm(dir, { recursive: true, force: true })
  }
})

describe('java-bonds', () => {
  const rev = 'd5ee2770d904329946612bda866aefcc370a5df7'

  it('initializes defaults and writes Spring properties and manifest', async () => {
    const dir = await makeJavaProjectDir(['@molecule/api-slug', '@molecule/api-utilities-csv'])
    const packages = await initializeJavaBonds(dir, 'demo', rev, ['@molecule/api-slug'])

    expect(packages).toEqual([
      '@molecule/api-bond',
      '@molecule/api-resource-user',
      '@molecule/api-slug',
      '@molecule/api-database-sqlite',
    ])
    const props = await readFile(
      join(dir, 'spring-boot/src/main/resources/molecule.properties'),
      'utf8',
    )
    expect(props).toContain('molecule.database=sqlite\n')
    expect(props).toContain('molecule.modules=@molecule/api-slug\n')
  })

  it('adds and swaps newly supported Java provider bonds cleanly', async () => {
    const dir = await makeJavaProjectDir()
    await initializeJavaBonds(dir, 'demo', rev, [])

    await changeJavaBonds(
      dir,
      [
        '@molecule/api-ai-google',
        '@molecule/api-emails-ses',
        '@molecule/api-queue-sqs',
        '@molecule/api-audit-database',
        '@molecule/api-webhook-http',
        '@molecule/api-content-classifier-openai',
        '@molecule/api-web-search-brave',
        '@molecule/api-notification-center-database',
      ],
      true,
    )

    let props = await readFile(
      join(dir, 'spring-boot/src/main/resources/molecule.properties'),
      'utf8',
    )
    expect(props).toContain('molecule.ai=google\n')
    expect(props).toContain('molecule.emails=ses\n')
    expect(props).toContain('molecule.queue=sqs\n')
    expect(props).toContain('molecule.audit=database\n')
    expect(props).toContain('molecule.webhook=http\n')
    expect(props).toContain('molecule.content-classifier=openai\n')
    expect(props).toContain('molecule.web-search=brave\n')
    expect(props).toContain('molecule.notification-center=database\n')

    await changeJavaBonds(dir, ['@molecule/api-ai-local'], true, {
      replace: '@molecule/api-ai-google',
    })
    await changeJavaBonds(dir, ['@molecule/api-emails-mailgun'], true, {
      replace: '@molecule/api-emails-ses',
    })
    await changeJavaBonds(dir, ['@molecule/api-webhook-queue'], true, {
      replace: '@molecule/api-webhook-http',
    })

    props = await readFile(join(dir, 'spring-boot/src/main/resources/molecule.properties'), 'utf8')
    expect(props).toContain('molecule.ai=local\n')
    expect(props).toContain('molecule.emails=mailgun\n')
    expect(props).toContain('molecule.webhook=queue\n')
  })

  it('plans Maven typecheck, lint, build, and unit steps for Java runtimes', () => {
    const plan = planCheckSteps(
      [
        {
          dir: '/proj/api',
          rel: 'api',
          runtime: 'java',
          scripts: {},
          workspaces: false,
          hasTsconfig: false,
          tsconfigReferences: false,
          playwrightConfig: null,
        },
      ],
      { steps: ['typecheck', 'lint', 'build', 'unit'], budgetMs: 600_000 },
    )
    expect(plan.steps.map((s) => [s.name, s.command])).toEqual([
      ['typecheck (api)', './mvnw -B compile'],
      ['lint (api)', './mvnw -B spotless:check'],
      ['build (api)', './mvnw -B package -DskipTests'],
      ['unit (api)', './mvnw -B test'],
    ])
    expect(plan.skipped).toEqual([])
  })
})
