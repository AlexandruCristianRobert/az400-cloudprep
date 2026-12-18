import {test} from 'node:test'
import assert from 'node:assert/strict'
import {grade,makeSession,complete} from '../src/engine.mjs'

const bank={questions:[{id:'cp-example',th:'3.4',a:[1],o:['x','y']}]}
bank.byId={'cp-example':bank.questions[0]}
const empty={records:{},history:[],days:{}}
const at=d=>new Date(2026,11,d,12).getTime()
const mark=(state,d,hit=true)=>grade(state,[{id:'cp-example',selected:[+hit]}],bank,at(d))
const record=state=>state.records['cp-example']
test('success on a different due day advances spacing, early repetitions preserve the due date',()=>{
  let s=mark(empty,18)
  s=mark(s,18)
  assert.equal(record(s).level,1)
  assert.equal(record(s).due,'2026-12-19')
  assert.equal(record(s).tries,2)
  assert.equal(record(s).retained,0)
  s=mark(s,19)
  assert.equal(record(s).retained,1)
  assert.equal(record(s).due,'2026-12-22')
  s=mark(s,20)
  assert.equal(record(s).due,'2026-12-22')
  assert.equal(record(s).retained,1)
  s=mark(s,22)
  assert.equal(record(s).due,'2026-12-29')
  assert.equal(record(s).retained,2)
  assert.equal(record(s).hits,5)
})

test('a correct guess keeps full credit and schedules a confident follow-up on another day',()=>{
  const guess=grade(empty,[{id:'cp-example',selected:[1],unsure:true}],bank,at(18))
  assert.equal(record(guess).right,true)
  assert.equal(record(guess).hits,1)
  assert.equal(record(guess).due,'2026-12-19')
  assert.equal(record(mark(guess,18)).unsure,true)
  assert.equal(record(mark(guess,19)).unsure,false)
  assert.equal(record(mark(guess,19)).retained,1)
  const again=grade(guess,[{id:'cp-example',selected:[1],unsure:true}],bank,at(19))
  assert.equal(record(again).retained,0)
  assert.equal(record(again).due,'2026-12-20')
})
test('correcting a miss today leaves a check tomorrow and does not count as delayed retrieval',()=>{
  let s=mark(mark(mark(empty,18),19),19,false)
  assert.equal(record(s).retained,0)
  assert.equal(record(s).due,'2026-12-19')
  s=mark(mark(s,19),19)
  assert.equal(record(s).due,'2026-12-20')
  assert.equal(record(s).retained,0)
  assert.equal(record(s).tries,5)
  assert.equal(record(s).firstRight,true)
  assert.equal(record(mark(empty,18,false)).firstRight,false)
  const legacy=mark({records:{'cp-example':{right:true,level:2,day:'2026-12-17',due:'2026-12-20'}},days:{}},18)
  assert.equal(record(legacy).firstRight,undefined)
  assert.equal(record(legacy).due,'2026-12-20')
})
test('linked sessions preserve completion beyond the bounded history, without credit for a blank run',()=>{
  const pathKey='check:3.4'
  const s=makeSession(bank,empty,{title:'Check',mode:'retry',ids:['cp-example'],pathKey},at(18))
  assert.equal(s.pathKey,pathKey)
  assert.equal(complete(empty,s,bank,at(18)).studyLog?.[pathKey],undefined)
  s.items[0].selected=[0]
  const scored=complete(empty,s,bank,at(18))
  assert.deepEqual(scored.studyLog[pathKey],{day:'2026-12-18',start:s.start,score:0,count:1})
  assert.equal(scored.history[0].pathKey,pathKey)
  assert.equal(record(scored).tries,1)
})
