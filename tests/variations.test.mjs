import {test} from 'node:test'
import assert from 'node:assert/strict'
import {units,finish,writing} from '../src/study/course.mjs'
import {openers} from '../src/study/openers.mjs'
import {variations} from '../src/study/variations.mjs'
import {missions} from '../src/study/conditions/missions.mjs'

test('each scheduled day has a second decision with different evidence or a different constraint',()=>{
  const keys=[...units,...finish].map(u=>u.id)
  assert.deepEqual(Object.keys(openers),keys)
  assert.deepEqual(Object.keys(variations),keys)
  for(const id of keys) {
    const base=openers[id]
    const version={...base,...variations[id]}
    assert.notEqual(version.prompt,base.prompt,id)
    assert.notEqual(version.why,base.why,id)
    assert.notEqual(version.options[version.right],base.options[base.right],id)
    for(const c of [base,version]) {
      assert.equal(c.nodes.length,3,id)
      assert.ok(c.options[c.right]&&c.rule&&c.caption&&c.why&&c.result,id)
      assert.equal(new Set(c.options).size,c.options.length)
    }
  }
})

test('the four days of typed practice have a matched job and title',()=>{
  assert.equal(Object.keys(writing).length,missions.length)
  for(const [unit,[id,title]] of Object.entries(writing)) {
    assert.ok(units.some(u=>u.id===unit))
    assert.equal(missions.find(m=>m.id===id).title,title)
  }
})
