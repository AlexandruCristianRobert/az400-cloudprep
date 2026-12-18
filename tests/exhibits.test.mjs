import test from 'node:test'
import assert from 'node:assert/strict'
import exhibits from '../study/exhibits/index.mjs'
import guides from '../study/guides/index.mjs'

const fields = {
  code: ['text'],
  table: ['headings', 'rows'],
  flow: ['steps'],
  chart: ['unit', 'values']
}

function text(value) {
  assert.equal(typeof value, 'string')
  assert.ok(value.trim(), 'Expected visible text')
}

function checkEvidence(x) {
  text(x.title)
  assert.ok(Object.hasOwn(fields, x.type), x.title)
  const expected = ['type', 'title', ...fields[x.type]]
  if ('focus' in x) expected.push('focus')
  assert.deepEqual(Object.keys(x).sort(), expected.sort(), x.title)

  let rows
  if (x.type === 'code') {
    text(x.text)
    rows = x.text.split('\n')
    assert.ok(rows.every(line => line.length <= 55), x.title)
  } else if (x.type === 'flow') {
    rows = x.steps
    rows.forEach(text)
  } else if (x.type === 'table') {
    rows = x.rows
    x.headings.forEach(text)
    assert.ok([2, 3].includes(x.headings.length), x.title)
    for (const cells of rows) {
      assert.equal(cells.length, x.headings.length, x.title)
      cells.forEach(text)
    }
  } else {
    text(x.unit)
    rows = x.values
    assert.equal(new Set(rows.map(pair => pair[0])).size, rows.length, x.title)
    for (const pair of rows) {
      assert.equal(pair.length, 2)
      text(pair[0])
      assert.ok(Number.isFinite(pair[1]) && pair[1] >= 0, x.title)
    }
  }
  assert.ok(rows.length > 0 && rows.length <= (x.type === 'code' ? 7 : 5), x.title)
  if ('focus' in x) {
    assert.ok(Array.isArray(x.focus) && x.focus.length > 0, x.title)
    assert.equal(new Set(x.focus).size, x.focus.length, x.title)
    for (const index of x.focus) {
      assert.ok(Number.isInteger(index) && index >= 0 && index < rows.length, x.title)
      if (x.type === 'code') text(rows[index])
    }
  }
}

test('every guide has an exhibit sequence in the same topic order', () => {
  assert.deepEqual(Object.keys(exhibits), Object.keys(guides))
})

for (const [topic, guide] of Object.entries(guides)) {
  test(topic + ' gives every worked step distinct, compact evidence', () => {
    const items = exhibits[topic]
    assert.equal(items.length, guide.walkthrough.length)
    assert.equal(new Set(items.map(x => x.title)).size, items.length)
    items.forEach(checkEvidence)
  })
}
