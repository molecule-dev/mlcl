// @vitest-environment node
/**
 * Wave 37 W37-01 lossless contract resolution, transitive closure, owner+symbol
 * deduplication, behavioral guarantee preservation, missing-export redirection,
 * explicit max_chars + opaque cursor pagination, and docs-sync contract artifact tests.
 *
 * @module
 */

import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'

import {
  DOC_SELECTOR_MAX,
  docCursorSchema,
  docMembersSchema,
  docSymbolsSchema,
} from '../../../mcp/src/doc-search-schema.js'
import { buildPackageDocContractArtifact, generateDocs } from '../docs-sync.js'
import {
  decodeDocContinuationCursor,
  DOC_CONTINUATION_CURSOR_PREFIX,
  DOC_TRANSPORT_MAX_CHARS,
  encodeDocContinuationCursor,
  paginateTextWithContinuationCursor,
} from '../package-contract.js'
import {
  renderPackageContract,
  renderPackageContractsBatchDetailed,
} from '../package-contract-renderer.js'
import {
  clearPackageContractCache,
  resolveMissingSymbolOwners,
  resolvePackageContract,
  resolvePackageTypesView,
} from '../package-contract-resolver.js'
import { getRawRegistry } from '../registry.js'
import type { Registry } from '../schema.js'

const tempDirs: string[] = []
const MLCL_ROOT = join(import.meta.dirname, '..', '..', '..')
const WORKSPACE_ROOT = join(MLCL_ROOT, '..')
const SDK_ESM = join(WORKSPACE_ROOT, 'node_modules', '@modelcontextprotocol', 'sdk', 'dist', 'esm')
const HAS_MCP_SDK = fs.existsSync(join(SDK_ESM, 'client', 'index.js'))

function makeTempWorkspace(prefix = 'mlcl-w37-transitive-'): string {
  const dir = fs.mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

function installFixturePackage(
  wsRoot: string,
  packageName: string,
  files: Record<string, string>,
  nodeModulesSubdir = 'node_modules',
): string {
  const pkgDir = join(wsRoot, nodeModulesSubdir, ...packageName.split('/'))
  fs.mkdirSync(pkgDir, { recursive: true })
  for (const [relPath, content] of Object.entries(files)) {
    const abs = join(pkgDir, relPath)
    fs.mkdirSync(dirname(abs), { recursive: true })
    fs.writeFileSync(abs, content, 'utf8')
  }
  return pkgDir
}

function installMinimalReact(wsRoot: string): void {
  installFixturePackage(wsRoot, 'react', {
    'package.json': JSON.stringify({
      name: 'react',
      version: '19.0.0',
      types: './index.d.ts',
    }),
    'index.d.ts': [
      'export type ReactNode = string | number | boolean | null | undefined;',
      'export interface ForwardRefExoticComponent<P> { (props: P): ReactNode; displayName?: string; }',
      'export interface FC<P = {}> { (props: P): ReactNode; }',
    ].join('\n'),
  })
}

async function createMcpClient(): Promise<{
  call: (
    name: string,
    args: Record<string, unknown>,
  ) => Promise<{ content?: Array<{ type: string; text?: string }>; isError?: boolean }>
  close: () => Promise<void>
}> {
  const { createStdioServer } = await import('../../../mcp/src/server.js')
  const { clearRemoteCaches } = await import('../../../mcp/src/remote.js')
  clearRemoteCaches()
  const { Client } = await import(join(SDK_ESM, 'client', 'index.js'))
  const { InMemoryTransport } = await import(join(SDK_ESM, 'inMemory.js'))
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  const server = createStdioServer()
  await server.connect(serverTransport)
  const client = new Client({ name: 'w37-transitive-test', version: '0.0.0' })
  await client.connect(clientTransport)
  return {
    call: (name, args) =>
      client.callTool({ name, arguments: args }) as Promise<{
        content?: Array<{ type: string; text?: string }>
        isError?: boolean
      }>,
    close: async () => {
      await client.close()
    },
  }
}

afterEach(() => {
  clearPackageContractCache()
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('W37-01: lossless transitive contract resolution, deduplication, guarantees, and pagination', () => {
  it('accepts 31-32 deduplicated React props across 8 components in ONE call without a 20-item rejection', async () => {
    expect(DOC_SELECTOR_MAX).toBe(256)

    // 32 raw member entries containing 1 duplicate ('onChange') -> 31 unique members.
    const props32Raw = [
      'variant',
      'color',
      'size',
      'loading',
      'loadingText',
      'fullWidth',
      'disabled',
      'onClick',
      'onChange',
      'onValueChange',
      'value',
      'defaultValue',
      'placeholder',
      'label',
      'error',
      'helperText',
      'required',
      'readOnly',
      'clearable',
      'rows',
      'maxLength',
      'options',
      'checked',
      'onCheckedChange',
      'onSubmit',
      'noValidate',
      'open',
      'onClose',
      'title',
      'padding',
      'elevated',
      'onChange',
    ]
    expect(props32Raw).toHaveLength(32)
    expect(new Set(props32Raw).size).toBe(31)

    // Schema accepts 32 raw (31 unique) members, deduplicates before counting up to 256, and rejects 257 unique.
    expect(docMembersSchema.safeParse(props32Raw).success).toBe(true)
    const unique256PlusDupes = [
      ...Array.from({ length: 256 }, (_, i) => `prop_${i}`),
      'prop_0',
      'prop_1',
      'prop_2',
      'prop_3',
    ]
    expect(docMembersSchema.safeParse(unique256PlusDupes).success).toBe(true)
    expect(docSymbolsSchema.safeParse(unique256PlusDupes).success).toBe(true)
    const unique257 = Array.from({ length: 257 }, (_, i) => `prop_${i}`)
    expect(docMembersSchema.safeParse(unique257).success).toBe(false)
    expect(docSymbolsSchema.safeParse(unique257).success).toBe(false)
    // Individual symbol name length stays bounded at 120 chars.
    expect(docSymbolsSchema.safeParse(['x'.repeat(121)]).success).toBe(false)

    // Resolve 8 React components + all 32 raw (31 unique) props in a single resolver and MCP call.
    const ws = makeTempWorkspace('mlcl-w37-8comp-')
    installMinimalReact(ws)
    installFixturePackage(ws, '@molecule/app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { ForwardRefExoticComponent, ReactNode } from 'react';",
        'export interface ButtonProps { variant?: string; color?: string; size?: string; loading?: boolean; loadingText?: string; fullWidth?: boolean; disabled?: boolean; onClick?: () => void; children?: ReactNode; }',
        'export interface InputProps { value?: string; defaultValue?: string; placeholder?: string; label?: string; error?: string; helperText?: string; required?: boolean; readOnly?: boolean; clearable?: boolean; onChange?: (v: string) => void; onValueChange?: (v: string) => void; }',
        'export interface TextareaProps { value?: string; rows?: number; maxLength?: number; onChange?: (v: string) => void; }',
        'export interface SelectProps { value?: string; options: Array<{ label: string; value: string }>; onChange?: (v: string) => void; }',
        'export interface CheckboxProps { checked?: boolean; onCheckedChange?: (checked: boolean) => void; label?: string; }',
        'export interface FormProps { onSubmit?: () => void; noValidate?: boolean; children?: ReactNode; }',
        'export interface ModalProps { open: boolean; onClose: () => void; title?: string; children?: ReactNode; }',
        'export interface CardProps { padding?: string; elevated?: boolean; children?: ReactNode; }',
        'export declare const Button: ForwardRefExoticComponent<ButtonProps>;',
        'export declare const Input: ForwardRefExoticComponent<InputProps>;',
        'export declare const Textarea: ForwardRefExoticComponent<TextareaProps>;',
        'export declare const Select: ForwardRefExoticComponent<SelectProps>;',
        'export declare const Checkbox: ForwardRefExoticComponent<CheckboxProps>;',
        'export declare const Form: ForwardRefExoticComponent<FormProps>;',
        'export declare const Modal: ForwardRefExoticComponent<ModalProps>;',
        'export declare const Card: ForwardRefExoticComponent<CardProps>;',
      ].join('\n'),
    })

    const components = [
      'Button',
      'Input',
      'Textarea',
      'Select',
      'Checkbox',
      'Form',
      'Modal',
      'Card',
    ]
    const contract = resolvePackageContract(
      {
        name: '@molecule/app-ui-react',
        symbols: components,
        members: props32Raw,
      },
      { fromDir: ws },
    )
    expect(contract.symbols.map((s) => s.name)).toEqual(components)
    const rendered = renderPackageContract(contract)
    expect(rendered).not.toContain('\u2014')
    for (const comp of components) {
      expect(rendered).toContain(`const ${comp}:`)
    }
    for (const expectedProp of [
      'loadingText',
      'onValueChange',
      'clearable',
      'onCheckedChange',
      'noValidate',
      'elevated',
    ]) {
      expect(rendered).toContain(expectedProp)
    }

    if (HAS_MCP_SDK) {
      const prevCwd = process.cwd()
      process.chdir(ws)
      const client = await createMcpClient()
      try {
        const res = await client.call('read_package_doc', {
          name: '@molecule/app-ui-react',
          symbols: components,
          members: props32Raw,
        })
        expect(res.isError).not.toBe(true)
        const text = res.content?.map((c) => c.text ?? '').join('\n') ?? ''
        expect(text).toContain('Button')
        expect(text).toContain('Card')
        expect(text).toContain('elevated')
        expect(text).not.toContain('\u2014')
      } finally {
        await client.close()
        process.chdir(prevCwd)
      }
    }
  })

  it('resolves full transitive ReactFormProps -> FormProps -> BaseProps -> ElementProps chain and preserves both React and core ButtonProps in ONE pass', () => {
    const ws = makeTempWorkspace('mlcl-w37-chain-')
    installMinimalReact(ws)

    installFixturePackage(ws, '@molecule/app-ui', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface ElementProps { id?: string; testId?: string; dir?: "ltr" | "rtl"; }',
        'export interface BaseProps extends ElementProps { className?: string; hidden?: boolean; }',
        'export interface FormProps extends BaseProps { action?: string; method?: "get" | "post"; noValidate?: boolean; }',
        'export type ButtonVariant = "solid" | "outline" | "ghost";',
        'export interface ButtonProps extends BaseProps { variant?: ButtonVariant; loading?: boolean; loadingText?: string; }',
      ].join('\n'),
    })

    installFixturePackage(ws, '@molecule/app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '2.0.0',
        dependencies: { '@molecule/app-ui': '2.0.0' },
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "import type { ForwardRefExoticComponent, ReactNode } from 'react';",
        "import type { ButtonProps as CoreButtonProps, FormProps } from '@molecule/app-ui';",
        'export interface ReactFormProps extends FormProps { children?: ReactNode; onSubmit?: (event: unknown) => void; }',
        'export interface ButtonProps extends CoreButtonProps { children?: ReactNode; onClick?: () => void; }',
        'export declare const Form: ForwardRefExoticComponent<ReactFormProps>;',
        'export declare const Button: ForwardRefExoticComponent<ButtonProps>;',
      ].join('\n'),
    })

    // 1. Transitive Form props chain in BOTH contract and types views.
    const formContract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['Form'] },
      { fromDir: ws },
    )
    const refNames = formContract.referencedTypes.map((t) => `${t.packageName}:${t.name}`)
    expect(refNames).toContain('@molecule/app-ui-react:ReactFormProps')
    expect(refNames).toContain('@molecule/app-ui:FormProps')
    expect(refNames).toContain('@molecule/app-ui:BaseProps')
    expect(refNames).toContain('@molecule/app-ui:ElementProps')

    const formRendered = renderPackageContract(formContract)
    expect(formRendered).toContain('interface ReactFormProps extends FormProps')
    expect(formRendered).toContain('interface FormProps extends BaseProps')
    expect(formRendered).toContain('interface BaseProps extends ElementProps')
    expect(formRendered).toContain('interface ElementProps')
    expect(formRendered).toContain('testId?: string;')
    expect(formRendered).not.toContain('\u2014')

    const formTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui-react', symbols: ['Form'] },
      { fromDir: ws },
    )
    expect(formTypes.doc).toContain('ReactFormProps')
    expect(formTypes.doc).toContain('FormProps')
    expect(formTypes.doc).toContain('BaseProps')
    expect(formTypes.doc).toContain('ElementProps')

    // 2. Owner+symbol deduplication preserves BOTH @molecule/app-ui-react ButtonProps AND @molecule/app-ui ButtonProps.
    const buttonContract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['Button'] },
      { fromDir: ws },
    )
    const buttonOwners = buttonContract.referencedTypes
      .filter((t) => t.name === 'ButtonProps')
      .map((t) => t.packageName)
    expect(buttonOwners).toContain('@molecule/app-ui-react')
    expect(buttonOwners).toContain('@molecule/app-ui')

    const buttonRendered = renderPackageContract(buttonContract)
    expect(buttonRendered).toContain('onClick?: () => void;')
    expect(buttonRendered).toContain('loadingText?: string;')
    expect(buttonRendered).toContain('ButtonVariant')

    const buttonTypes = resolvePackageTypesView(
      { name: '@molecule/app-ui-react', symbols: ['Button'] },
      { fromDir: ws },
    )
    expect(buttonTypes.doc).toContain('onClick?: () => void;')
    expect(buttonTypes.doc).toContain('loadingText?: string;')
    expect(buttonTypes.doc).toContain('from @molecule/app-ui')

    // 3. Real workspace verification when @molecule/app-ui-react is installed.
    if (
      fs.existsSync(join(WORKSPACE_ROOT, 'node_modules', '@molecule/app-ui-react', 'package.json'))
    ) {
      const realForm = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: ['Form'] },
        { fromDir: WORKSPACE_ROOT },
      )
      const realRefNames = realForm.referencedTypes.map((t) => `${t.packageName}:${t.name}`)
      expect(realRefNames).toContain('@molecule/app-ui:FormProps')
      expect(realRefNames).toContain('@molecule/app-ui:BaseProps')
      expect(realRefNames).toContain('@molecule/app-ui:ElementProps')

      const realButton = resolvePackageContract(
        { name: '@molecule/app-ui-react', symbols: ['Button'] },
        { fromDir: WORKSPACE_ROOT },
      )
      const realButtonPropsOwners = realButton.referencedTypes
        .filter((t) => t.name === 'ButtonProps')
        .map((t) => t.packageName)
      expect(realButtonPropsOwners).toContain('@molecule/app-ui')
    }
  })

  it('resolves ClassMap -> UIClassMap with inherited display/when and DisplayBox hidden literal in ONE pass', () => {
    const ws = makeTempWorkspace('mlcl-w37-classmap-')
    installFixturePackage(ws, '@molecule/app-ui', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        "export type DisplayBox = 'block' | 'inline' | 'flex' | 'grid' | 'hidden';",
        'export type StyleCondition = boolean | string | undefined;',
        'export interface UIClassMapPrimitives {',
        '  display(value: DisplayBox): string;',
        '  when(condition: StyleCondition, className: string): string;',
        '}',
        'export interface UIClassMap extends UIClassMapPrimitives {',
        '  surface: string;',
        '  card: string;',
        '}',
        'export declare function getClassMap(): UIClassMap;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      {
        name: '@molecule/app-ui',
        symbols: ['ClassMap'],
        members: ['display', 'hidden', 'when'],
      },
      { fromDir: ws },
    )
    const missingDiag = contract.diagnostics.find(
      (d) => d.code === 'missing_symbol' && d.target === 'ClassMap',
    )
    const rep = missingDiag?.replacement
    expect(rep).toBeDefined()
    expect(rep?.name).toBe('UIClassMap')
    expect(rep?.selectedMembers?.map((m) => m.name)).toEqual(
      expect.arrayContaining(['display', 'when']),
    )
    expect(rep?.referencedTypes?.some((t) => t.name === 'DisplayBox')).toBe(true)
    expect(
      rep?.memberLiteralHints?.some((h) => h.includes('"hidden"') && h.includes('DisplayBox')),
    ).toBe(true)

    const rendered = renderPackageContract(contract)
    expect(rendered).toContain('UIClassMap')
    expect(rendered).toContain('display: (value: DisplayBox) => string;')
    expect(rendered).toContain('when: (condition: StyleCondition, className: string) => string;')
    expect(rendered).toContain("'hidden'")
    expect(rendered).toContain('DisplayBox')
    expect(rendered).not.toContain('\u2014')

    const typesView = resolvePackageTypesView(
      {
        name: '@molecule/app-ui',
        symbols: ['ClassMap'],
        members: ['display', 'hidden', 'when'],
      },
      { fromDir: ws },
    )
    expect(typesView.doc).toContain('UIClassMap')
    expect(typesView.doc).toContain('display')
    expect(typesView.doc).toContain('when')
    expect(typesView.doc).toContain('DisplayBox')
    expect(typesView.doc).toContain("'hidden'")

    // Real workspace check when @molecule/app-ui is installed.
    if (fs.existsSync(join(WORKSPACE_ROOT, 'node_modules', '@molecule/app-ui', 'package.json'))) {
      const realContract = resolvePackageContract(
        {
          name: '@molecule/app-ui',
          symbols: ['ClassMap'],
          members: ['display', 'hidden', 'when'],
        },
        { fromDir: WORKSPACE_ROOT },
      )
      const realRendered = renderPackageContract(realContract)
      expect(realRendered).toContain('UIClassMap')
      expect(realRendered).toContain('display')
      expect(realRendered).toContain('when')
      expect(realRendered).toContain('DisplayBox')
      expect(realRendered).toContain("'hidden'")
    }
  })

  it('redirects missing QueryContent to exact owning package @molecule/app-query-react across sub-app node_modules and registry', () => {
    const ws = makeTempWorkspace('mlcl-w37-redirect-')
    fs.writeFileSync(
      join(ws, 'package.json'),
      JSON.stringify({ name: 'test-monorepo', private: true, workspaces: ['app', 'api'] }),
      'utf8',
    )
    installMinimalReact(ws)
    installFixturePackage(ws, '@molecule/app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function Button(): null;\n',
    })
    // Install @molecule/app-query-react inside nested sub-app `app/node_modules`.
    installFixturePackage(
      ws,
      '@molecule/app-query-react',
      {
        'package.json': JSON.stringify({
          name: '@molecule/app-query-react',
          version: '2.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': [
          'export interface QueryContentProps<T> { data: T | undefined; loading: boolean; }',
          'export declare function QueryContent<T>(props: QueryContentProps<T>): null;',
        ].join('\n'),
      },
      join('app', 'node_modules'),
    )

    const owners = resolveMissingSymbolOwners(['QueryContent'], '@molecule/app-ui-react', {
      fromDir: ws,
    })
    expect(owners['QueryContent']?.map((o) => o.packageName)).toContain('@molecule/app-query-react')

    const contract = resolvePackageContract(
      { name: '@molecule/app-ui-react', symbols: ['QueryContent'] },
      { fromDir: ws },
    )
    const missingQuery = contract.diagnostics.find(
      (d) => d.code === 'missing_symbol' && d.target === 'QueryContent',
    )
    expect(missingQuery?.externalOwners?.[0]).toEqual(
      expect.objectContaining({
        packageName: '@molecule/app-query-react',
        importPath: '@molecule/app-query-react',
      }),
    )
    const rendered = renderPackageContract(contract)
    expect(rendered).toContain('@molecule/app-query-react')
    expect(rendered).toContain("exported by '@molecule/app-query-react'")
    expect(rendered).not.toContain('\u2014')

    // Even in an isolated workspace without app/node_modules, registry fallback locates @molecule/app-query-react.
    const emptyWs = makeTempWorkspace('mlcl-w37-reg-redirect-')
    const regOwners = resolveMissingSymbolOwners(['QueryContent'], '@molecule/app-ui-react', {
      fromDir: emptyWs,
      registryPackages: getRawRegistry().packages,
    })
    expect(regOwners['QueryContent']?.map((o) => o.packageName)).toContain(
      '@molecule/app-query-react',
    )
  })

  it('preserves @molecule/api-resource-comment 400 unlisted vs 404 denied precedence and option JSDoc on first read', () => {
    const ws = makeTempWorkspace('mlcl-w37-comment-')
    installFixturePackage(ws, '@molecule/api-resource-comment', {
      'package.json': JSON.stringify({
        name: '@molecule/api-resource-comment',
        version: '2.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface CreateCommentRouterOptions {',
        '  /** Whitelist of resource types accepted by comment routes. Unlisted resource types fail with 400 before parent access checks run. */',
        '  allowedResourceTypes: readonly string[];',
        '  /** Policy hook checking whether the caller can read the parent resource. Denied or nonexistent parents fail with 404. */',
        '  canReadParent?: (resourceType: string, resourceId: string, actorId: string | null) => Promise<boolean>;',
        '}',
        'export declare function createCommentRouter(options: CreateCommentRouterOptions): { routes: string[] };',
      ].join('\n'),
      'README.md': [
        '# @molecule/api-resource-comment',
        '',
        '## Behavioral Guarantees',
        '',
        '- Status precedence: requests targeting an unlisted resource type not in `allowedResourceTypes` return `400` before `canReadParent` is invoked.',
        '- Privacy and access policy: when `canReadParent` returns false or the parent record does not exist, both list and create endpoints return `404` so unauthorized callers cannot distinguish missing from private parents.',
        '- Author ownership: only the comment author or a moderator may update or delete an existing comment; other authenticated callers receive `403` and unauthenticated callers receive `401`.',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@molecule/api-resource-comment', symbols: ['createCommentRouter'] },
      { fromDir: ws },
    )
    const rendered = renderPackageContract(contract)
    expect(rendered).toContain('400')
    expect(rendered).toContain('404')
    expect(rendered).toContain('allowedResourceTypes')
    expect(rendered).toContain('canReadParent')
    expect(rendered).toContain('unlisted resource type')
    expect(rendered).not.toContain('\u2014')

    const typesView = resolvePackageTypesView(
      { name: '@molecule/api-resource-comment', symbols: ['createCommentRouter'] },
      { fromDir: ws },
    )
    expect(typesView.doc).toContain('400')
    expect(typesView.doc).toContain('404')
    expect(typesView.doc).toContain('allowedResourceTypes')
    expect(typesView.doc).toContain('canReadParent')

    // Real workspace package check when installed.
    if (
      fs.existsSync(
        join(WORKSPACE_ROOT, 'node_modules', '@molecule/api-resource-comment', 'package.json'),
      )
    ) {
      const realContract = resolvePackageContract(
        { name: '@molecule/api-resource-comment' },
        { fromDir: WORKSPACE_ROOT },
      )
      const realRendered = renderPackageContract(realContract)
      expect(realRendered).toContain('400')
      expect(realRendered).toContain('404')
      expect(realRendered).not.toContain('\u2014')
    }
  })

  it('strictly enforces explicit max_chars with honest omission reporting and opaque continuation cursors', () => {
    const ws = makeTempWorkspace('mlcl-w37-explicit-budget-')
    installFixturePackage(ws, '@acme/large-contract', {
      'package.json': JSON.stringify({
        name: '@acme/large-contract',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface AlphaConfig {',
        ...Array.from({ length: 12 }, (_, i) => `  alphaField${i}: string;`),
        '}',
        'export interface BetaConfig {',
        ...Array.from({ length: 12 }, (_, i) => `  betaField${i}: number;`),
        '}',
        'export declare function runAlpha(cfg: AlphaConfig): Promise<void>;',
        'export declare function runBeta(cfg: BetaConfig): Promise<void>;',
        'export declare function runGamma(id: string): Promise<boolean>;',
      ].join('\n'),
      'README.md': [
        '# @acme/large-contract',
        '',
        '## Behavioral Guarantees',
        '',
        '- Rejects unlisted tenant namespaces with `400` before performing authorization lookup.',
        '- Returns `404` when a caller lacks read permission on a private record so private existence is never disclosed.',
        '- Returns `403` when an authenticated user attempts to mutate a record owned by another actor.',
        '- Enforces strict idempotency keys across concurrent retry requests for 24 hours.',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@acme/large-contract', symbols: ['runAlpha', 'runBeta', 'runGamma'] },
      { fromDir: ws },
    )

    // Omitted maxChars renders everything completely with zero omissions.
    const fullDetailed = renderPackageContractsBatchDetailed([contract])
    expect(fullDetailed.fullText.length).toBeLessThanOrEqual(DOC_TRANSPORT_MAX_CHARS)
    expect(fullDetailed.entries[0]?.omittedGuaranteesCount ?? 0).toBe(0)
    expect(fullDetailed.fullText).toContain('runAlpha')
    expect(fullDetailed.fullText).toContain('runBeta')
    expect(fullDetailed.fullText).toContain('runGamma')
    expect(fullDetailed.fullText).toContain('400')
    expect(fullDetailed.fullText).toContain('404')

    // Explicit tight maxChars strictly bounds output and discloses omissions honestly.
    const tightDetailed = renderPackageContractsBatchDetailed([contract], { maxChars: 650 })
    expect(tightDetailed.fullText.length).toBeLessThanOrEqual(650)
    expect((tightDetailed.fullText.match(/^```/gm) ?? []).length % 2).toBe(0)
    expect(tightDetailed.fullText).not.toContain('\u2014')
    const entry = tightDetailed.entries[0]!
    expect(
      entry.truncated ||
        (entry.omittedGuaranteesCount ?? 0) > 0 ||
        tightDetailed.fullText.includes('Omitted'),
    ).toBe(true)

    // Opaque continuation cursor pagination splits cleanly on whole-block boundaries and resets on digest mismatch.
    const multiBlockText = Array.from(
      { length: 20 },
      (_, i) =>
        `### Block ${i}\n\n\`\`\`ts\nexport interface Block_${i} {\n  id: string;\n  value: number;\n}\n\`\`\``,
    ).join('\n\n')
    const selHash = 'read_package_doc:@acme/large-contract'

    const pages: string[] = []
    let cursor: string | undefined
    for (let step = 0; step < 12; step++) {
      const page = paginateTextWithContinuationCursor({
        fullText: multiBlockText,
        pkg: '@acme/large-contract',
        ver: '1.0.0',
        view: 'contract',
        selHash,
        maxChars: 550,
        cursor,
      })
      expect(page.text.length).toBeLessThanOrEqual(550)
      expect((page.text.match(/^```/gm) ?? []).length % 2).toBe(0)
      expect(Boolean(page.cursorReset)).toBe(false)
      pages.push(page.text)
      if (!page.truncated) {
        expect(page.nextCursor).toBeUndefined()
        break
      }
      expect(page.nextCursor).toBeDefined()
      expect(page.nextCursor!.startsWith(DOC_CONTINUATION_CURSOR_PREFIX)).toBe(true)
      expect(docCursorSchema.safeParse(page.nextCursor).success).toBe(true)
      cursor = page.nextCursor
    }
    const joined = pages.join('\n\n')
    expect(joined).toContain('interface Block_0')
    expect(joined).toContain('interface Block_19')

    // Stale cursor with mismatched selection or digest resets deterministically to offset 0.
    const staleCursor = encodeDocContinuationCursor({
      v: 1,
      pkg: '@acme/large-contract',
      ver: '1.0.0',
      digest: 'deadbeef00000000',
      view: 'contract',
      selHash: 'other-selection',
      offset: 400,
      pageSize: 550,
    })
    expect(decodeDocContinuationCursor(staleCursor)?.offset).toBe(400)
    const resetPage = paginateTextWithContinuationCursor({
      fullText: multiBlockText,
      pkg: '@acme/large-contract',
      ver: '1.0.0',
      view: 'contract',
      selHash,
      maxChars: 550,
      cursor: staleCursor,
    })
    expect(resetPage.cursorReset).toBe(true)
    expect(resetPage.text).toContain('interface Block_0')
  })

  it('terminates cleanly on cyclic and mutually recursive types without infinite loops', () => {
    const ws = makeTempWorkspace('mlcl-w37-cycles-')
    installFixturePackage(ws, '@acme/graph-types', {
      'package.json': JSON.stringify({
        name: '@acme/graph-types',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': [
        'export interface NodeA { id: string; b?: NodeB; self?: NodeA; }',
        'export interface NodeB { label: string; a: NodeA; children: TreeNode<NodeA>[]; }',
        'export interface TreeNode<T> { value: T; parent?: TreeNode<T>; children: TreeNode<T>[]; }',
        'export declare function traverseGraph(root: NodeA): TreeNode<NodeB>;',
      ].join('\n'),
    })

    const contract = resolvePackageContract(
      { name: '@acme/graph-types', symbols: ['traverseGraph'] },
      { fromDir: ws },
    )
    const names = contract.referencedTypes.map((t) => t.name)
    expect(names).toContain('NodeA')
    expect(names).toContain('NodeB')
    expect(names).toContain('TreeNode')
    expect(new Set(names).size).toBe(names.length)

    const typesView = resolvePackageTypesView(
      { name: '@acme/graph-types', symbols: ['traverseGraph'] },
      { fromDir: ws },
    )
    expect(typesView.doc).toContain('interface NodeA')
    expect(typesView.doc).toContain('interface NodeB')
    expect(typesView.doc).toContain('interface TreeNode<T>')
  })

  it('emits structured PackageDocContractArtifact alongside md in docs-sync.ts', async () => {
    const ws = makeTempWorkspace('mlcl-w37-docs-sync-')
    const pkgRel = 'packages/api/utilities/sample'
    const pkgAbs = join(ws, pkgRel)
    fs.mkdirSync(join(pkgAbs, 'src'), { recursive: true })

    fs.writeFileSync(
      join(pkgAbs, 'package.json'),
      JSON.stringify({
        name: '@molecule/api-sample',
        version: '1.2.3',
        description: 'Sample utility package.',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'utf8',
    )
    fs.writeFileSync(
      join(pkgAbs, 'src', 'index.ts'),
      [
        '/**',
        ' * Sample utility helpers for contract generation tests.',
        ' *',
        ' * ## Behavioral Guarantees',
        ' *',
        ' * - Rejects empty input strings with a deterministic `400` validation error.',
        ' * - Never mutates caller-supplied options objects.',
        ' *',
        ' * @example',
        ' * ```ts',
        " * import { formatLabel } from '@molecule/api-sample'",
        " * const label = formatLabel({ text: 'hello' })",
        ' * ```',
        ' *',
        ' * @module',
        ' */',
        '',
        'export interface FormatLabelOptions {',
        '  text: string;',
        '  uppercase?: boolean;',
        '}',
        '',
        'export function formatLabel(options: FormatLabelOptions): string {',
        '  return options.uppercase ? options.text.toUpperCase() : options.text;',
        '}',
      ].join('\n'),
      'utf8',
    )

    const sampleEntry = {
      path: pkgRel,
      type: 'utility' as const,
      stack: 'api' as const,
      category: 'utilities',
      description: 'Sample utility package.',
    }
    const registry = {
      packages: {
        '@molecule/api-sample': sampleEntry,
      },
    } as unknown as Registry

    const generated = await generateDocs(registry, ws)
    expect(generated).toHaveLength(1)
    const doc = generated[0]!
    expect(doc.md).toContain('# @molecule/api-sample')
    expect(doc.contract).toBeDefined()
    expect(doc.contract.schemaVersion).toBe(1)
    expect(doc.contract.name).toBe('@molecule/api-sample')
    expect(doc.contract.version).toBe('1.2.3')
    expect(doc.contract.summary).toContain('Sample utility helpers')
    expect(doc.contract.exports.map((e) => e.name)).toEqual(
      expect.arrayContaining(['FormatLabelOptions', 'formatLabel']),
    )
    expect(doc.contract.firstExample).toContain(
      "import { formatLabel } from '@molecule/api-sample'",
    )
    expect(doc.contract.behavioralGuarantees).toEqual(
      expect.arrayContaining([
        expect.stringContaining('400'),
        expect.stringContaining('Never mutates'),
      ]),
    )
    expect(JSON.stringify(doc.contract)).not.toContain('\u2014')

    // Direct helper check also produces consistent artifact.
    const direct = buildPackageDocContractArtifact(
      '@molecule/api-sample',
      {
        description: 'Direct summary',
        exports: [
          {
            name: 'ping',
            kind: 'function',
            signature: 'function ping(): string',
            declaration: 'export declare function ping(): string;',
          },
        ],
        examples: ['const x = ping()'],
      },
      sampleEntry,
      { name: '@molecule/api-sample', version: '1.2.3' },
      doc.entryPoints ?? [],
    )
    expect(direct.schemaVersion).toBe(1)
    expect(direct.exports[0]?.name).toBe('ping')
    expect(direct.firstExample).toBe('const x = ping()')
  })

  it('Wave 37 Phase 5: real @molecule/api-resource-comment/express preserves 400 vs 404 precedence and allowedResourceTypes JSDoc across contract, types, and MCP read_package_doc', async () => {
    const siblingCommentDir = join(
      WORKSPACE_ROOT,
      'molecule',
      'packages',
      'api',
      'resources',
      'comment',
    )
    let commentPkgDir: string
    if (
      fs.existsSync(join(siblingCommentDir, 'package.json')) &&
      fs.existsSync(join(siblingCommentDir, 'dist', 'router.d.ts'))
    ) {
      commentPkgDir = siblingCommentDir
    } else if (
      fs.existsSync(join(siblingCommentDir, 'package.json')) &&
      fs.existsSync(join(siblingCommentDir, 'src', 'router.ts'))
    ) {
      const stagedWs = makeTempWorkspace('mlcl-w37-comment-transpiled-')
      commentPkgDir = join(stagedWs, 'node_modules', '@molecule', 'api-resource-comment')
      fs.mkdirSync(join(commentPkgDir, 'dist'), { recursive: true })
      fs.copyFileSync(join(siblingCommentDir, 'package.json'), join(commentPkgDir, 'package.json'))
      if (fs.existsSync(join(siblingCommentDir, 'README.md'))) {
        fs.copyFileSync(join(siblingCommentDir, 'README.md'), join(commentPkgDir, 'README.md'))
      }
      for (const rel of ['router.ts', 'types.ts', 'validation.ts', 'index.ts']) {
        const srcPath = join(siblingCommentDir, 'src', rel)
        if (!fs.existsSync(srcPath)) continue
        const emitted = ts.transpileDeclaration(fs.readFileSync(srcPath, 'utf8'), {
          compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext },
        })
        fs.writeFileSync(
          join(commentPkgDir, 'dist', rel.replace(/\.ts$/, '.d.ts')),
          emitted.outputText,
          'utf8',
        )
      }
    } else {
      const stagedWs = makeTempWorkspace('mlcl-w37-comment-fixture-')
      commentPkgDir = installFixturePackage(stagedWs, '@molecule/api-resource-comment', {
        'package.json': JSON.stringify({
          name: '@molecule/api-resource-comment',
          version: '1.8.7',
          exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './express': { types: './dist/router.d.ts', import: './dist/router.js' },
          },
        }),
        'dist/index.d.ts': 'export interface Comment { id: string; body: string; }\n',
        'dist/router.d.ts': [
          '/**',
          ' * Configurable Express router factory for `@molecule/api-resource-comment`.',
          ' *',
          ' * @module',
          ' *',
          ' * @remarks',
          ' * ### Behavioral Guarantees',
          ' *',
          ' * - **HTTP status precedence (`createCommentRouter`):**',
          ' *   - `POST /:resourceType/:resourceId/comments`: `401` (unauthenticated when `allowGuestComments` is `false`) -> `400` (invalid `:resourceType` or unlisted in `allowedResourceTypes`, checked BEFORE access policy) -> `404` (denied, closed, or unregistered parent access policy) -> `201` with `Comment`.',
          ' *   - `GET /:resourceType/:resourceId/comments` and `/count`: `400` (invalid `:resourceType` or unlisted in `allowedResourceTypes`, checked BEFORE access policy) -> `404` (denied, closed, or unregistered parent access policy) -> `200`.',
          ' *   - Single-comment routes (`/comments/:commentId` GET/PUT/DELETE/replies): `404` (missing comment, unlisted `allowedResourceTypes`, or denied/closed/unregistered parent access policy).',
          ' */',
          'export interface CreateCommentRouterOptions {',
          '  /** Allow unauthenticated callers to post comments. Defaults to `false`. */',
          '  allowGuestComments?: boolean;',
          '  /** Require a registered parent-resource access policy, failing closed with `404`. Defaults to `false`. */',
          '  requireAccessPolicy?: boolean;',
          '  /**',
          '   * Optional explicit allowlist of `:resourceType` values accepted by the router.',
          '   * Resource-scoped routes reject unlisted types with `400`; single-comment routes hide',
          '   * comments belonging to unlisted types with `404`.',
          '   */',
          '  allowedResourceTypes?: readonly string[];',
          '  /** Default page size when `?limit=` is omitted (1 to 100, `RangeError` otherwise). Defaults to `20`. */',
          '  defaultLimit?: number;',
          '}',
          'export declare function createCommentRouter(options?: CreateCommentRouterOptions): unknown;',
        ].join('\n'),
      })
    }
    expect(fs.existsSync(join(commentPkgDir, 'dist', 'router.d.ts'))).toBe(true)

    // 1. Direct resolvePackageContract + resolvePackageTypesView against ./express for BOTH symbols.
    for (const targetSymbol of ['createCommentRouter', 'CreateCommentRouterOptions'] as const) {
      const contract = resolvePackageContract(
        {
          name: '@molecule/api-resource-comment',
          subpath: './express',
          symbols: [targetSymbol],
        },
        { fromDir: WORKSPACE_ROOT, packageDir: commentPkgDir },
      )
      const rendered = renderPackageContract(contract)
      expect(rendered, `contract(${targetSymbol}) includes 400`).toContain('400')
      expect(rendered, `contract(${targetSymbol}) includes 404`).toContain('404')
      expect(rendered.toLowerCase(), `contract(${targetSymbol}) includes unlisted`).toContain(
        'unlisted',
      )
      expect(rendered, `contract(${targetSymbol}) includes allowedResourceTypes`).toContain(
        'allowedResourceTypes',
      )
      expect(
        rendered,
        `contract(${targetSymbol}) preserves 400 unlisted allowedResourceTypes precedence before access policy`,
      ).toMatch(
        /allowlist|reject unlisted types with 400|400[^.\n]*unlisted[^.\n]*allowedResourceTypes[^.\n]*before access policy/i,
      )
      expect(
        rendered,
        `contract(${targetSymbol}) preserves 404 single-comment unlisted allowedResourceTypes rule`,
      ).toMatch(/404[^.\n]*unlisted[^.\n]*allowedResourceTypes|unlisted types with 404/i)
      expect(rendered, `contract(${targetSymbol}) zero em-dash`).not.toContain('\u2014')

      const typesView = resolvePackageTypesView(
        {
          name: '@molecule/api-resource-comment',
          subpath: './express',
          symbols: [targetSymbol],
        },
        { fromDir: WORKSPACE_ROOT, packageDir: commentPkgDir },
      )
      expect(typesView.found).toBe(true)
      expect(typesView.doc, `types(${targetSymbol}) includes 400`).toContain('400')
      expect(typesView.doc, `types(${targetSymbol}) includes 404`).toContain('404')
      expect(typesView.doc.toLowerCase(), `types(${targetSymbol}) includes unlisted`).toContain(
        'unlisted',
      )
      expect(typesView.doc, `types(${targetSymbol}) includes allowedResourceTypes`).toContain(
        'allowedResourceTypes',
      )
      expect(typesView.doc, `types(${targetSymbol}) preserves allowedResourceTypes JSDoc`).toMatch(
        /allowlist|reject unlisted types with 400/i,
      )
      expect(typesView.doc, `types(${targetSymbol}) zero em-dash`).not.toContain('\u2014')
    }

    // 2. Real MCP read_package_doc against a workspace pointing to the comment package.
    const mlclMcpSdkEsm = join(
      MLCL_ROOT,
      'mcp',
      'node_modules',
      '@modelcontextprotocol',
      'sdk',
      'dist',
      'esm',
    )
    const mcpSdkEsm = fs.existsSync(join(mlclMcpSdkEsm, 'client', 'index.js'))
      ? mlclMcpSdkEsm
      : HAS_MCP_SDK
        ? SDK_ESM
        : null
    expect(mcpSdkEsm).not.toBeNull()
    const ws = makeTempWorkspace('mlcl-w37-real-comment-mcp-')
    const scopeDir = join(ws, 'node_modules', '@molecule')
    fs.mkdirSync(scopeDir, { recursive: true })
    fs.symlinkSync(commentPkgDir, join(scopeDir, 'api-resource-comment'), 'dir')

    process.env.DO_NOT_TRACK = '1'
    const { createStdioServer } = await import('../../../mcp/src/server.js')
    const { Client } = await import(join(mcpSdkEsm!, 'client', 'index.js'))
    const { InMemoryTransport } = await import(join(mcpSdkEsm!, 'inMemory.js'))
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
    const mcpServer = createStdioServer({ mode: 'compact' })
    await mcpServer.connect(serverTransport)
    const client = new Client({ name: 'real-comment-check', version: '0.0.0' })
    await client.connect(clientTransport)
    try {
      for (const view of ['contract', 'types'] as const) {
        for (const targetSymbol of ['createCommentRouter', 'CreateCommentRouterOptions'] as const) {
          const res = (await client.callTool({
            name: 'read_package_doc',
            arguments: {
              name: '@molecule/api-resource-comment/express',
              view,
              symbols: [targetSymbol],
              directory: ws,
            },
          })) as { content: Array<{ type: string; text?: string }>; isError?: boolean }
          expect(res.isError).not.toBe(true)
          const body = res.content.map((c) => c.text ?? '').join('\n')
          expect(body, `mcp ${view}(${targetSymbol}) includes 400`).toContain('400')
          expect(body, `mcp ${view}(${targetSymbol}) includes 404`).toContain('404')
          expect(body.toLowerCase(), `mcp ${view}(${targetSymbol}) includes unlisted`).toContain(
            'unlisted',
          )
          expect(body, `mcp ${view}(${targetSymbol}) includes allowedResourceTypes`).toContain(
            'allowedResourceTypes',
          )
          expect(body, `mcp ${view}(${targetSymbol}) zero em-dash`).not.toContain('\u2014')
        }
      }
    } finally {
      await client.close()
      delete process.env.DO_NOT_TRACK
    }
  })

  it('Wave 37 Phase 5: reports truncated=true and omittedReferencedTypes honestly when depth-16 guard stops traversal', () => {
    const ws = makeTempWorkspace('mlcl-w37-depth16-')
    const chainDecls = Array.from({ length: 19 }, (_, idx) =>
      idx < 18
        ? `export interface Chain${idx} { next: Chain${idx + 1}; level: ${idx}; }`
        : `export interface Chain${idx} { leaf: string; }`,
    )
    chainDecls.push('export declare function startChain(head: Chain0): void;')
    installFixturePackage(ws, '@acme/deep-chain', {
      'package.json': JSON.stringify({
        name: '@acme/deep-chain',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': chainDecls.join('\n'),
    })

    const typesView = resolvePackageTypesView(
      { name: '@acme/deep-chain', symbols: ['startChain'] },
      { fromDir: ws },
    )
    expect(typesView.found).toBe(true)
    expect(typesView.truncated).toBe(true)
    expect(typesView.omittedReferencedTypes).toContain('Chain16')
    expect(typesView.doc).toContain('Additional referenced types')
    expect(typesView.nextRequest).toBeDefined()
  })

  it('Wave 37 Phase 5: resolves QueryContent -> @molecule/app-query-react in >256-package node_modules without registry fallback', () => {
    const ws = makeTempWorkspace('mlcl-w37-large-nm-')
    installFixturePackage(ws, '@molecule/app-ui-react', {
      'package.json': JSON.stringify({
        name: '@molecule/app-ui-react',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function CardContent(): unknown;\n',
    })
    for (let i = 0; i < 270; i++) {
      const slug = `aaa-filler-${String(i).padStart(3, '0')}`
      installFixturePackage(ws, `@molecule/${slug}`, {
        'package.json': JSON.stringify({
          name: `@molecule/${slug}`,
          version: '1.0.0',
          exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
        }),
        'dist/index.d.ts': `export declare const filler_${i}: number;\n`,
      })
    }
    installFixturePackage(ws, '@molecule/zzz-query-react', {
      'package.json': JSON.stringify({
        name: '@molecule/zzz-query-react',
        version: '1.0.0',
        exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' } },
      }),
      'dist/index.d.ts': 'export declare function QueryContent(): unknown;\n',
    })

    const owners = resolveMissingSymbolOwners(['QueryContent'], '@molecule/app-ui-react', {
      fromDir: ws,
      overlayDir: null,
    })
    expect(owners['QueryContent']?.map((o) => o.packageName)).toContain('@molecule/zzz-query-react')
  })
})
