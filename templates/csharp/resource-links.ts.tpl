    if (process.env.MOL_CSHARP_E2E_LINKS === '1') {
      await test.step('Save bookmarks, follow a post, and toggle reactions', async () => {
        const observed = await page.evaluate(async () => {
          const id = crypto.randomUUID()
          const changes: number[] = []
          async function mutate(path: string, method: string, body?: object): Promise<void> {
            const response = await fetch('/api/' + path, {
              method,
              ...(body && {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              }),
            })
            changes.push(response.status)
          }
          async function lookup(path: string): Promise<unknown> {
            const response = await fetch('/api/' + path)
            if (!response.ok) throw new Error('Lookup failed for ' + path)
            return response.json()
          }
          const target = 'post/' + id
          const reactions = target + '/reactions'
          async function state() {
            return Promise.all([
              lookup('bookmarks/check/' + target),
              lookup('follow/check/' + target),
              lookup(reactions),
            ])
          }
          await mutate('bookmarks', 'POST', { resourceType: 'post', resourceId: id })
          await mutate('follow/' + target, 'POST')
          await mutate(reactions, 'POST', { type: 'like' })
          const active = await state()
          await mutate('bookmarks/' + target, 'DELETE')
          await mutate('follow/' + target, 'DELETE')
          await mutate(reactions, 'DELETE')
          return { changes, active, cleared: await state() }
        })
        expect(observed.changes).toEqual([201, 201, 201, 204, 204, 204])
        expect(observed.active).toEqual([
          { bookmarked: true },
          { following: true },
          { total: 1, counts: { like: 1 }, userReactions: ['like'] },
        ])
        expect(observed.cleared).toEqual([
          { bookmarked: false },
          { following: false },
          { total: 0, counts: {}, userReactions: [] },
        ])
      })
    }
