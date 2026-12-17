import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {isRight,makeSession,grade,complete,spokenChoices,streak,localDay,summarize} from '../src/engine.mjs'

const load = file => JSON.parse(readFileSync(new URL('../public/'+file,import.meta.url)))
const bank = load('data/bank.json')
bank.byId = Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const empty = {records:{},days:{},history:[],saved:[]}
const now = new Date(2026,11,17,23,59).getTime()

test('timed mock uses all five weights, preserves choices and grades only after submission',()=>{
  const mock = makeSession(bank,empty,{mode:'mock'},now)
  assert.equal(mock.deadline,now+4800000)
  assert.deepEqual(bank.domains.map(d=>mock.items.filter(x=>bank.byId[x.id].th[0]===d.id).length),[5,5,21,5,4])
  assert.equal(new Set(mock.items.map(x=>x.id)).size,40)
  for(const item of mock.items){
    const q=bank.byId[item.id]
    assert.deepEqual([...item.order].sort(),q.o.map((_,i)=>i))
    assert.equal(item.checked,false)
    item.selected=[...q.a].reverse()
  }
  mock.items[1].selected=[]
  const result=complete(empty,mock,bank,now)
  assert.equal(result.history[0].score,39)
  assert.equal(result.days['2026-12-17'],39)
  assert.equal(result.active,null)
  assert.equal(summarize(bank,result.records).reduce((sum,d)=>sum+d.right,0),39)
})
test('multi-select requires every correct choice and no extras',()=>{
  const q=bank.questions.find(q=>q.a.length>1)
  assert.equal(isRight(q,[q.a[0]]),false)
  assert.equal(isRight(q,[...q.a,88]),false)
  assert.equal(isRight(q,[...q.a].reverse()),true)
})
test('theme and subtopic filters, bookmarks, spaced reviews and partial session bookkeeping',()=>{
  const question=bank.questions.find(q=>q.th==='3.4')
  const id=question.id
  const set=makeSession(bank,empty,{mode:'quiz',count:100,filter:question.th,topic:question.t})
  assert.ok(set.items.every(x=>bank.byId[x.id].t===question.t&&bank.byId[x.id].th==='3.4'))
  let state=grade({...empty,saved:[id]},[{id,selected:[-1]}],bank,now)
  for (const mode of ['saved','missed','due']) {
    assert.deepEqual(makeSession(bank,state,{mode,count:10},now).items.map(x=>x.id),[id])
  }
  const item={id,selected:question.a,checked:true}
  state=grade(state,[item],bank,now)
  assert.equal(state.records[id].due,'2026-12-18')
  assert.equal(makeSession(bank,state,{mode:'due',count:10},now),null)
  state=complete(state,{items:[item]},bank,now)
  assert.equal(state.records[id].tries,2)
  state=grade(state,[item],bank,now+86400000)
  assert.equal(state.records[id].due,'2026-12-21')
  assert.equal(streak(state.days,now+86400000),2)
  assert.equal(streak(state.days,now+86400000*2),2)
  assert.equal(streak(state.days,now+86400000*3),0)
  assert.equal(localDay(now),'2026-12-17')
})
test('speech maps English letters and numbers to displayed positions',()=>{
  assert.deepEqual(spokenChoices('A and C',4),[0,2])
  assert.deepEqual(spokenChoices('It should be D.',4),[3])
  assert.deepEqual(spokenChoices('I see D',4),[3])
  assert.deepEqual(spokenChoices('Bravo, three',4),[1,2])
  assert.deepEqual(spokenChoices('E',4),[])
})
test('all lessons in the media library include audio, video, poster and captions',()=>{
  const clips = load('media/clips.json')
  assert.equal(new Set(clips.map(c=>c.domain)).size,5)
  for (const c of clips) {
    assert.ok(bank.themes.some(t=>t.id===c.theme&&t.domain===c.domain))
    assert.ok(c.duration>60&&c.transcript.length>400)
    for (const ext of ['mp4','mp3','vtt','jpg']) assert.ok(statSync(new URL('../public/media/'+c.id+'.'+ext,import.meta.url)).size>500)
  }
})
