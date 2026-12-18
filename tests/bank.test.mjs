import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import authored from '../practice/index.mjs'

const assets = new URL('../public/', import.meta.url)
const read = file => readFileSync(new URL(file, assets), 'utf8')
const { domains, themes, questions } = JSON.parse(read('data/bank.json'))

test('published questions come exclusively from the CloudPrep authorship files', () => {
  assert.deepEqual(JSON.parse(read('data/bank.json')),JSON.parse(JSON.stringify(authored)))
  assert.deepEqual(domains.map(d=>d.id), ['1','2','3','4','5'])
  assert.equal(new Set(themes.map(t=>t.id)).size,19)
  assert.equal(new Set(questions.map(q=>q.id)).size,questions.length)
  assert.equal(new Set(questions.map(q=>q.q.toLowerCase().trim())).size,questions.length)
  assert.equal(themes.find(t=>t.slug==='bicep').id,'3.9')
  for (const t of themes) {
    assert.ok(domains.some(d=>d.id===t.domain))
    assert.equal(t.trainer,'labs/'+t.slug+'.html')
    const drills=questions.filter(q=>q.th===t.id&&!q.study)
    assert.equal(drills.filter(q=>!q.level).length,10,t.id)
    const challenge=drills.filter(q=>q.level==='challenge')
    assert.equal(challenge.length,5,t.id)
    assert.ok(challenge.every(q=>q.exhibit),t.id)
    assert.ok(drills.every(q=>t.topics[q.t]),t.id)
  }
  for (const {id,th,q,a,o,e,kind,rows,reference,exhibit} of questions) {
    assert.match(id,/^cp-[a-z0-9-]+$/)
    assert.ok(themes.some(t=>t.id===th),id)
    assert.match(authored.references[reference],/^https:\/\//)
    assert.ok(['single','multiple','match','sequence'].includes(kind),id)
    if(kind==='match') assert.equal(rows.length,o.length,id)
    if(kind==='sequence'||kind==='match') assert.equal(a.length,o.length,id)
    if(kind==='multiple') assert.ok(a.length>1&&a.length<o.length,id)
    if(kind==='single') assert.equal(a.length,1,id)
    assert.equal(new Set(a).size,a.length,id)
    assert.ok(o.length>=3&&o.length<=6,id)
    assert.equal(new Set(o).size,o.length,id)
    assert.ok(a.every(i=>Number.isInteger(i)&&i>=0&&i<o.length),id)
    for (const field of [q,e,...o,...(rows||[])]) {
      assert.ok(field.trim()&&field.split('`').length%2===1,id)
      assert.doesNotMatch(field,/&(?:lt|gt|amp|quot);|<\/?(?:b|code|em|i|span|a|div|p)\b/i,id)
    }
    if(exhibit) {
      assert.ok(exhibit.title&&['flow','table','code','chart'].includes(exhibit.type),id)
      if(exhibit.type==='table') assert.ok(exhibit.rows.every(row=>row.length===exhibit.headings.length),id)
      if(exhibit.type==='chart') assert.ok(exhibit.values.every(([,v])=>Number.isFinite(v)&&v>=0),id)
    }
  }
})

test('each illustrated case has six ordered, self-contained decisions with evidence',()=>{
  const {studies}=authored
  assert.ok(studies.length>=6)
  assert.equal(new Set(studies.map(c=>c.id)).size,studies.length)
  for(const study of studies) {
    assert.ok(study.title && study.brief)
    const items=questions.filter(q=>q.study===study.id)
    assert.deepEqual(items.map(q=>q.id),study.ids)
    assert.equal(items.length,6)
    assert.ok(items.every(q=>q.exhibit))
    for (const q of items.filter(q=>['single','multiple'].includes(q.kind))) {
      assert.equal(q.why.length,q.o.length,q.id)
      q.why.forEach((note,i)=>assert.ok(q.a.includes(i)?note===null:note?.length>25,q.id))
    }
    const cover=readFileSync(new URL('practice/'+study.id+'.webp',assets))
    assert.equal(cover.toString('ascii',8,12),'WEBP')
    assert.ok(cover.length<200000)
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
