import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import fieldwork from '../study/fieldwork/index.mjs'
import { step, solve, retry } from '../study/fieldwork/author.mjs'

const read = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
const lessons = read('public/data/lessons.json')
const course = read('practice/course.json')

// Identify the intended actions by meaning rather than by their display positions.
// Each marker must match just one choice, including after an editor reorders options.
const decisions = {
  '1.1': ['two hours on Monday', 'Fixes AB#718, related to AB#719', 'Deploy rota-41'],
  '1.2': ['twelve days', 'Help retest', 'three of four'],
  '1.3': ['with v4.9', 'labels: ["*"]', 'published and prerelease = false'],
  '2.1': ['push bypass', 'Ask Cal', 'auto-complete with a squash'],
  '2.2': ['rescue 4cc51f9', '--staged --worktree -- map.json', 'git diff --cached'],
  '3.1': ['Publish 2.7.0', 'locked Ink 1.4.2', 'Pin 2.6.4'],
  '3.2': ['real router', 'VSTest and current/**/*.trx', 'own missing-file check'],
  '3.3': ['Restrict Bench', 'Probe -equals B', 'At 10:03'],
  '3.4': ['isOutput=true', "dependencies.Sign.outputs['stamp.packageId']", 'test -n "$PACKAGE_ID" || exit 1'],
  '3.5': ['test queue', 'drain its three orders', 'regenerate only 89–90'],
  '3.6': ['nullable LockerId', 'Exclusion.Users', 'verify refresh'],
  '3.7': ['site will still exist', 'all three tags', 'run plan C'],
  '3.8': ['Cache NUGET_PACKAGES', 'dotnet restore --locked-mode', 'H2 cold and warm'],
  '3.9': ["resourceGroup(platformSub, 'shared')", 'vault.properties.vaultUri', 'keys.outputs.endpoint'],
  '4.1': ['two user-assigned identities', 'Message Sender on requests', 'Message Processor on requests'],
  '4.2': ['issuer, audience and subject', 'environment:Prod%3AEast', 'Restrict the environment'],
  '4.3': ['warn-only to false', 'runtime, development', 'Pixel'],
  '5.1': ['“Live departures”', 'at least 3 of 5', 'Attach Transit'],
  '5.2': ['percentile(DurationMs, 95) by AppRoleInstance', 'language retry policy', 'before joining']
}

function text(value, context) {
  assert.equal(typeof value, 'string', context)
  assert.ok(value.trim(), context)
  assert.equal(value, value.trim(), context)
}

function exhibit(e, context) {
  text(e.title, context)
  switch (e.type) {
    case 'table':
      assert.ok(e.headings.length >= 2 && e.rows.length >= 2, context)
      for (const row of e.rows) assert.equal(row.length, e.headings.length, context)
      for (const cell of [...e.headings, ...e.rows.flat()]) text(cell, context)
      break
    case 'code':
      text(e.text, context)
      break
    case 'flow':
      assert.ok(e.steps.length >= 2, context)
      for (const label of e.steps) text(label, context)
      break
    case 'chart':
      text(e.unit, context)
      assert.ok(e.values.length >= 2, context)
      for (const [label, value] of e.values) {
        text(label, context)
        assert.ok(Number.isFinite(value) && value >= 0, context)
      }
      break
    default:
      assert.fail('Unsupported exhibit for ' + context)
  }
}

test('study topics, lessons and guided incidents cover the same skills', () => {
  const keys = Object.keys(fieldwork).sort()
  assert.deepEqual(keys, lessons.map(lesson => lesson.theme).sort())
  assert.deepEqual(keys, course.themes.map(theme => theme.id).sort())
  assert.deepEqual(keys, Object.keys(decisions).sort())
  const incidents = Object.values(fieldwork)
  const steps = incidents.flatMap(incident => incident.steps)
  assert.equal(new Set(incidents.map(item => item.title)).size, keys.length)
  assert.equal(new Set(steps.map(item => item.task)).size, steps.length)
  assert.equal(new Set(steps.map(item => item.hint)).size, steps.length)
  assert.equal(new Set(steps.map(item => JSON.stringify(item.exhibit))).size, steps.length)
  assert.ok(new Set(steps.map(item => item.correct)).size >= 3)
})

for (const [id, incident] of Object.entries(fieldwork)) {
  test(id + ' · ' + incident.title + ' has complete evidence, decisions and feedback', () => {
    for (const value of [incident.title, incident.brief, incident.takeaway]) text(value, id)
    const source = new URL(incident.source)
    assert.equal(source.protocol, 'https:')
    assert.ok(['learn.microsoft.com', 'docs.github.com', 'github.com', 'git-scm.com'].includes(source.hostname))
    assert.ok(source.pathname.length > 1)
    assert.equal(incident.steps.length, 3)
    for (const [i, s] of incident.steps.entries()) {
      const context = id + ' · ' + s.title
      for (const value of [s.title, s.task, s.hint, s.success]) text(value, context)
      assert.notEqual(s.hint, s.task)
      assert.notEqual(s.hint, s.success)
      exhibit(s.exhibit, context)
      assert.ok([3, 4].includes(s.choices.length), context)
      assert.equal(new Set(s.choices.map(c => c.text)).size, s.choices.length, context)
      assert.equal(new Set(s.choices.map(c => c.feedback)).size, s.choices.length, context)
      assert.ok(Number.isInteger(s.correct) && s.correct >= 0 && s.correct < s.choices.length, context)
      const intended = decisions[id][i]
      assert.equal(s.choices.filter(c => c.text.includes(intended)).length, 1, context)
      for (const [index, choice] of s.choices.entries()) {
        text(choice.text, context)
        text(choice.feedback, context)
        assert.notEqual(choice.feedback, choice.text)
        assert.equal(choice.text.includes(intended), index === s.correct, context)
        assert.equal(choice.feedback === s.success, index === s.correct, context)
      }
    }
  })
}

test('a step cannot be authored with zero or multiple solutions', () => {
  const args = ['Invalid step', 'Choose', 'Hint', {}]
  assert.throws(() => step(...args, retry('A', 'Try again')), /one solution/)
  assert.throws(() => step(...args, solve('A', 'Good'), solve('B', 'Good')), /one solution/)
})
