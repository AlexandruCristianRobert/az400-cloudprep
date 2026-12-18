import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import guides from '../study/guides/index.mjs'

const bank = JSON.parse(readFileSync(new URL('../public/data/bank.json', import.meta.url), 'utf8'))
const items = new Map(bank.questions.map(q => [q.id, q]))

function assertText(text, context) {
  assert.equal(typeof text, 'string', context)
  assert.ok(text.trim().length, context)
  assert.equal(text.split('`').length % 2, 1, 'Unclosed inline code in ' + context)
}

test('every study topic has its own worked problem', () => {
  assert.deepEqual(Object.keys(guides).sort(), bank.themes.map(t => t.id).sort())
  assert.equal(new Set(Object.values(guides).map(g => g.question)).size, bank.themes.length)
})

for (const [id, guide] of Object.entries(guides)) {
  test(id + ' has complete steps, decisions and documentation', () => {
    assertText(guide.question, id + ' question')
    assertText(guide.principle, id + ' principle')
    for (const [section, fields, min, max] of [
      ['walkthrough', ['label', 'action', 'why'], 3, 5],
      ['comparisons', ['option', 'when', 'limit'], 3, 6],
      ['sources', ['name', 'url'], 1, Infinity]
    ]) {
      const entries = guide[section]
      assert.ok(Array.isArray(entries) && entries.length >= min && entries.length <= max, section)
      assert.equal(new Set(entries.map(row => row[fields[0]])).size, entries.length, section)
      for (const row of entries) {
        for (const field of fields) assertText(row[field], section + ' ' + field)
      }
    }
    const links = guide.sources.map(s => new URL(s.url))
    assert.equal(new Set(links.map(url => url.href)).size, links.length)
    assert.ok(links.every(url => url.protocol === 'https:' && url.pathname.length > 1))
    assert.ok(links.some(url => ['learn.microsoft.com', 'docs.github.com'].includes(url.hostname)))
  })

  test(id + ' sends learners to distinct stand-alone questions in this topic', () => {
    assert.ok(Array.isArray(guide.transfer) && guide.transfer.length >= 3 && guide.transfer.length <= 5)
    assert.equal(new Set(guide.transfer).size, guide.transfer.length)
    for (const key of guide.transfer) {
      const question = items.get(key)
      assert.ok(question, key)
      assert.equal(question.th, id, key)
      assert.ok(!question.study, key)
    }
  })
}
