import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const assets = new URL('../public/', import.meta.url)
const read = file => readFileSync(new URL(file, assets), 'utf8')
const { domains, themes, questions } = JSON.parse(read('data/bank.json'))

test('all 19 quizzes retain distinct IDs, working topic indexes, and answer keys', () => {
  assert.deepEqual(domains.map(d => d.id), ['1', '2', '3', '4', '5'])
  assert.equal(new Set(themes.map(t => t.id)).size, 19)
  assert.equal(new Set(questions.map(q => q.id)).size, 1900)
  assert.equal(new Set(questions.map(q => q.q.toLowerCase().trim())).size, questions.length)
  assert.equal(questions.filter(q => q.a.length > 1).length, 262)
  assert.equal(questions.filter(q => q.code).length, 113)
  assert.equal(themes.find(t => t.slug === 'bicep').id, '3.9')
  for (const t of themes) {
    assert.ok(domains.some(d => d.id === t.domain))
    const subset = questions.filter(q => q.th === t.id)
    assert.equal(subset.length, 100, t.slug)
    assert.equal(t.trainer, 'labs/' + t.slug + '.html')
    for (const { id, q, t: topic, a, o, e, code, lang } of subset) {
      assert.ok(id.startsWith(t.slug + ':') && t.topics[topic], id)
      assert.ok(a.length > 0 && a.length < o.length, id)
      assert.equal(new Set(a).size, a.length, id)
      assert.equal(new Set(o).size, o.length, id)
      assert.ok(a.every(i => Number.isInteger(i) && i >= 0 && i < o.length), id)
      const requested = q.match(/(?:choose|select|which) (two|three|2|3)\b/i)
      if (requested) assert.equal(a.length, /two|2/i.test(requested[1]) ? 2 : 3, id)
      if (code) assert.ok(typeof code === 'string' && lang, id)
      for (const text of [q, e, ...o]) {
        assert.ok(text.trim().length && text.split('`').length % 2 === 1, id)
        assert.doesNotMatch(text, /&(?:lt|gt|amp|quot);|<\/?(?:b|code|em|i|span|a|div|p)\b/i, id)
      }
    }
  }
})

const labs = [...themes, { slug: 'azure-pipelines', exercises: 12 }]
test('labs are self-contained and use local, project-relative routes and progress keys', () => {
  assert.equal(readdirSync(new URL('labs/', assets)).filter(f => f.endsWith('.html')).length, 20)
  assert.equal(labs.reduce((total, l) => total + l.exercises, 0), 1025)
  const routes = new Set(['labs', 'practice/3.9', ...labs.map(l => 'labs/' + l.slug)])
  for (const { slug } of labs) {
    const html = read('labs/' + slug + '.html')
    assert.doesNotMatch(html, /<(?:iframe|object|link|embed|form)\b|\bsrc=["']|\b(?:fetch|eval)\(|XMLHttpRequest/i)
    assert.ok(html.includes('az400:lab:' + slug + ':'))
    assert.ok(html.includes('store.set("done",') && html.includes('store.get("done",'))
    for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
      assert.ok(href.startsWith('../#/') && routes.has(href.slice('../#/'.length)), href)
    }
  }
})

// The tutorials and the early collaboration trainer have their own grading APIs.
function check(ctx, slug, ex, i, input) {
  if (slug === 'bicep') return ex.checks.every(c => c.r.test(input))
  if (slug === 'azure-pipelines') return ctx.runChecks(i, input).every(c => c.ok)
  if (slug === 'collaboration') {
    if (ex.kind === 'code') return ctx.gradeCode(ex, input).every(c => c.ok)
    if (ex.kind === 'text') return ctx.gradeText(ex, input)
    return ctx.gradeChoice(ex, [].concat(input))
  }
  return ctx.grade(ex, input).ok
}

// Exercise the browser graders with both model solutions and invalid attempts.
for (const { slug, exercises } of labs) {
  test(slug + ' accepts ' + exercises + ' solutions and rejects empty attempts', () => {
    const html = read('labs/' + slug + '.html')
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
    const context = {}
    const logic = slug === 'bicep' ? script.split('const store = {')[0] : script
    const items = runInNewContext(logic + '\n;typeof MODULES === "undefined" ? LESSONS.map(l => l.exercise) : MODULES.flatMap(m => m.exercises)', context, {
      timeout: 2000, contextCodeGeneration: { strings: false, wasm: false }
    })
    assert.equal(items.length, exercises)
    assert.equal(new Set(items.map((e, i) => e.id ?? i)).size, exercises)
    items.forEach((ex, index) => {
      const label = ex.id ?? String(index)
      const accepts = value => check(context, slug, ex, index, value)
      let answer = ex.answer ?? ex.solution
      if (ex.type === 'order') answer = ex.items.map((row, i) => i)
      if (ex.type === 'match') {
        answer = ex.rows?.map(row => row[1]) ?? ex.items.map(it => it.a)
        assert.ok(answer.every(item => (ex.choices ?? ex.options).includes(item)), label)
      }
      if (ex.type === 'fill') answer = ex.blanks.map(b => b[0])
      if (ex.type === 'num') answer = ex.fields.map(f => String(f.a))
      if (ex.options && ex.answer != null) assert.ok([].concat(ex.answer).every(i => i in ex.options), label)
      assert.ok(accepts(answer), label)
      assert.ok(!accepts(ex.solution ? '' : []), label)
      for (const value of ex.tests?.pass ?? []) assert.ok(accepts(value), label)
      for (const value of ex.tests?.fail ?? []) assert.ok(!accepts(value), label)
      if (ex.type === 'kql') {
        for (const value of ex.accept ?? []) assert.ok(accepts(value), label)
        for (const value of ex.reject ?? []) assert.ok(!accepts(value), label)
      }
    })
  })
}
