// @vitest-environment jsdom
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { act, createElement, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'

import { copyTemplateFiles } from '../scaffold.js'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('Wave 29e Stream E4: two-page routed Header and navigation templates', () => {
  it('exercises two routed pages cleanly in Header.test.tsx and navigation.test.tsx templates (auth and no-auth)', async () => {
    const authDir = makeTempDir('mlcl-w29e-two-routes-auth-')
    const noAuthDir = makeTempDir('mlcl-w29e-two-routes-noauth-')
    await copyTemplateFiles(authDir, 'react', 'two-route-auth', {}, new Set(['auth']), ['en'])
    await copyTemplateFiles(noAuthDir, 'react', 'two-route-noauth', {}, new Set(), ['en'])

    for (const dir of [authDir, noAuthDir]) {
      const headerTestSrc = readFileSync(join(dir, 'src', 'components', 'Header.test.tsx'), 'utf8')
      const navTestSrc = readFileSync(join(dir, 'src', '__tests__', 'navigation.test.tsx'), 'utf8')

      expect(headerTestSrc).not.toContain('\u2014')
      expect(navTestSrc).not.toContain('\u2014')
      expect(headerTestSrc).toContain('nav a[href^="/"]')
      expect(headerTestSrc).toContain('secondary')
      expect(navTestSrc).toContain('header nav a[href^="/"]')
      expect(navTestSrc).toContain('secondLink')
    }

    // Mount a real two-page React app matching the Header.test.tsx + navigation.test.tsx contract.
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    function TwoRouteApp(): ReactElement {
      const { pathname } = useLocation()
      return createElement(
        'div',
        null,
        createElement(
          'header',
          null,
          createElement(
            'nav',
            { 'aria-label': 'Primary' },
            createElement(
              Link,
              { to: '/', 'aria-current': pathname === '/' ? 'page' : undefined },
              'Home',
            ),
            createElement(
              Link,
              { to: '/archive', 'aria-current': pathname === '/archive' ? 'page' : undefined },
              'Archive',
            ),
          ),
        ),
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/', element: createElement('h1', null, 'Home Page') }),
          createElement(Route, {
            path: '/archive',
            element: createElement('h1', null, 'Archive Page'),
          }),
          createElement(Route, { path: '*', element: createElement('h1', null, 'Other Page') }),
        ),
      )
    }

    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    try {
      await act(async () => {
        root.render(
          createElement(MemoryRouter, { initialEntries: ['/other'] }, createElement(TwoRouteApp)),
        )
      })
      const links = [...container.querySelectorAll<HTMLAnchorElement>('header nav a[href^="/"]')]
      expect(links).toHaveLength(2)
      const [firstLink, secondLink] = links
      expect(firstLink!.getAttribute('aria-current')).toBeNull()
      expect(secondLink!.getAttribute('aria-current')).toBeNull()

      await act(async () => {
        firstLink!.click()
      })
      expect(container.querySelector('h1')?.textContent).toBe('Home Page')
      expect(container.querySelector('header nav a[href="/"]')?.getAttribute('aria-current')).toBe(
        'page',
      )
      expect(
        container.querySelector('header nav a[href="/archive"]')?.getAttribute('aria-current'),
      ).toBeNull()

      await act(async () => {
        secondLink!.click()
      })
      expect(container.querySelector('h1')?.textContent).toBe('Archive Page')
      expect(
        container.querySelector('header nav a[href="/archive"]')?.getAttribute('aria-current'),
      ).toBe('page')
      expect(
        container.querySelector('header nav a[href="/"]')?.getAttribute('aria-current'),
      ).toBeNull()
    } finally {
      await act(async () => {
        root.unmount()
      })
      container.remove()
    }
  })
})
