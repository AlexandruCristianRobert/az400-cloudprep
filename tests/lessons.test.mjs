import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {matches} from '../src/engine.mjs'

const load = name => JSON.parse(readFileSync(new URL('../public/data/' + name + '.json', import.meta.url), 'utf8'))
const lessons = load('lessons')

test('Every quiz theme has one lesson, worked example and primary source', () => {
  const expected = load('bank').themes.map(theme => theme.id).sort()
  assert.deepEqual(lessons.map(lesson => lesson.theme).sort(), expected)
  for (const {theme, title, intro, steps, example, trap, source} of lessons) {
    assert.ok(steps.length >= 3, theme)
    const fields = [title, intro, trap, example.title, example.code, example.explanation,
      ...steps.flatMap(step => [step.title, step.body])]
    for (const field of fields) assert.ok(typeof field === 'string' && field.trim(), theme)
    assert.match(source, /^https:\/\/(learn\.microsoft\.com|docs\.github\.com)\/en(-us)?\//)
  }
})

test('Voice prompts are unique, accept their model answers and reject an echoed question', () => {
  const prompts = new Set()
  for (const {theme, recall} of lessons) {
    assert.ok(recall.length >= 3, theme)
    for (const {prompt, answer, keywords} of recall) {
      assert.ok(prompt.trim() && !prompts.has(prompt), prompt)
      prompts.add(prompt)
      assert.equal(matches(answer, keywords), true, answer)
      assert.equal(matches(prompt, keywords), false, prompt)
    }
  }
})
