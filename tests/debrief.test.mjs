import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reviewList,finishDecision} from '../src/practice/debrief.mjs'

const bank={byId:Object.fromEntries(['a','b','c','d','e'].map(id=>[id,{id,a:[0],o:['pass','skip']}]))}
const history={start:123,score:3,mode:'mock',pathKey:'mock:2026-12-28',items:[
  {id:'a',selected:[0]}, {id:'b',selected:[0],unsure:true}, {id:'c',selected:[1],flagged:true},
  {id:'d',selected:[0],flagged:true,unsure:true}, {id:'e',selected:[]}
]}
const initial={history:[{start:234},history],records:{},days:{'2026-12-28':4},studyLog:{}}
test('review incorrect and incomplete decisions first, include each flag or guess once',()=>{
  const list=reviewList(bank,history)
  assert.deepEqual(list.map(i=>i.id),['c','e','b','d'])
  assert.deepEqual(list.map(i=>i.number),[3,5,2,4])
  assert.deepEqual(list.map(i=>i.label),['Missed · Flagged','Incomplete','Unsure','Unsure · Flagged'])
  assert.deepEqual(reviewList(bank,{items:history.items.slice(0,1)}),[])
})
test('finish in order, resume only the outstanding decisions and never rewrite the score or practice history',()=>{
  let state=initial
  const finish=id=>finishDecision(bank,state,123,id,'2026-12-29')
  assert.equal(finish('b'),state)
  assert.equal(finishDecision(bank,state,12,'c'),state)
  for(const id of ['c','e','b','d']) {
    assert.ok(!state.studyLog['debrief:2026-12-28'])
    state=finish(id)
    assert.equal(finish(id),state)
    assert.equal(state.history[1].score,3)
    assert.deepEqual(state.records,{})
    assert.equal(state.days,initial.days)
    assert.equal(state.history[0],initial.history[0])
  }
  assert.equal(state.history[1].reviewed,4)
  assert.deepEqual(state.studyLog['debrief:2026-12-28'],{day:'2026-12-29'})
  const ordinary={...initial,history:[{...history,pathKey:'baseline:2026-12-28',reviewed:3}]}
  assert.deepEqual(finishDecision(bank,ordinary,123,'d').studyLog,{})
})
