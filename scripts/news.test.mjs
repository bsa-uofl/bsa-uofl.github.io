import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const newsDir = new URL('../content/news/', import.meta.url)
const publicDir = fileURLToPath(new URL('../public/', import.meta.url))

test('news entries have unique ids, valid dates, and available local images', () => {
  assert.equal(existsSync(new URL('../content/news.json', import.meta.url)), false)
  const filenames = readdirSync(newsDir).filter(name => name.endsWith('.json'))
  assert.ok(filenames.length > 0, 'Expected at least one news entry')
  const ids = new Set()
  for (const filename of filenames) {
    const post = JSON.parse(readFileSync(new URL(filename, newsDir), 'utf8'))
    assert.match(post.id, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, filename)
    assert.ok(!ids.has(post.id), `Duplicate news id: ${post.id}`)
    ids.add(post.id)
    assert.ok(typeof post.title === 'string' && post.title.trim(), `${filename}: headline required`)
    assert.ok(typeof post.summary === 'string' && post.summary.trim(), `${filename}: summary required`)
    assert.match(post.date, /^\d{4}-\d{2}-\d{2}$/, `${filename}: invalid date format`)
    assert.equal(new Date(`${post.date}T00:00:00Z`).toISOString().slice(0, 10), post.date, `${filename}: invalid date`)
    for (const field of ['image', 'socialImage']) {
      if (!post[field]) continue
      assert.ok(typeof post[field] === 'string' && post[field].startsWith('/news/'), `${filename}: ${field} must use News photos`)
      assert.ok(existsSync(join(publicDir, post[field].slice(1))), `${filename}: ${field} is missing`)
    }
  }
})
