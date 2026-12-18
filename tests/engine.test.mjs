import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {isRight,makeSession,grade,complete,spokenChoices,streak,localDay,summarize,choicePool,isAnswered,restorePractice,assignMatch,followUp} from '../src/engine.mjs'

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
    item.selected=q.kind==='multiple' ? [...q.a].reverse() : [...q.a]
  }
  mock.items[1].selected=[]
  const result=complete(empty,mock,bank,now)
  assert.equal(result.history[0].score,39)
  assert.equal(Object.keys(result.records).length,39)
  assert.equal(result.records[mock.items[1].id],undefined)
  assert.equal(result.days['2026-12-17'],39)
  assert.equal(result.active,null)
  assert.equal(summarize(bank,result.records).reduce((sum,d)=>sum+d.right,0),39)
})
test('a blank mock keeps earlier records and does not create study days',()=>{
  const active=makeSession(bank,empty,{mode:'mock'},now)
  const id=active.items[0].id
  const prior={...empty,records:{[id]:{right:true,tries:1,hits:1,level:1}}}
  const result=complete(prior,active,bank,active.deadline)
  assert.deepEqual(result.records,prior.records)
  assert.deepEqual(result.days,{})
  assert.equal(result.history[0].score,0)
  assert.equal(result.history[0].items.length,40)
})
test('multi-select requires every correct choice and no extras',()=>{
  const q=bank.questions.find(q=>q.kind==='multiple')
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

test('study recommendations use the most missed topic and offer fresh material',()=>{
  const sample=(th,correct=false)=>bank.questions.filter(q=>q.th===th&&!q.study&&!q.level)
    .map(q=>({id:q.id,selected:correct?q.a:[]}))
  const items=[sample('1.2')[0], ...sample('3.4').slice(0,2), ...sample('3.4',true).slice(2,5)]
  const seen=sample('3.4')[5].id
  const focus=followUp(bank,{records:{[seen]:{right:true}}},{items})
  assert.equal(focus.id,'3.4')
  assert.equal(focus.missed,2)
  assert.equal(focus.total,5)
  assert.equal(focus.ids.length,5)
  assert.ok(focus.ids.every(id=>bank.byId[id].th==='3.4'&&id!==seen&&!items.some(item=>item.id===id)))
  const tie=followUp(bank,empty,{items:items.filter(i=>i!==items[2])})
  assert.equal(tie.id,'1.2')
  const clean=followUp(bank,empty,{items:sample('2.1',true)})
  assert.equal(clean.ids.length,5)
  assert.ok(clean.ids.every(id=>bank.byId[id].th==='2.1'&&bank.byId[id].level==='challenge'))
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

test('positional grading, swaps and spoken answers preserve sequence',()=>{
  for (const q of bank.questions.filter(q=>['match','sequence'].includes(q.kind))) {
    assert.equal(isRight(q,q.a),true,q.id)
    assert.equal(isRight(q,[...q.a].reverse()),false,q.id)
    assert.equal(isAnswered(q,[null,...q.a.slice(1)]),false)
    assert.equal(isAnswered(q,[0,...q.a.slice(0,-1)]),false)
  }
  assert.deepEqual(assignMatch([1,0,2],0,0),[0,1,2])
  assert.deepEqual(assignMatch([1,null,2],1,2),[1,2,null])
  assert.deepEqual(spokenChoices('C, A, then B',3,true),[2,0,1])
  assert.deepEqual(spokenChoices('A A B',3,true),[])
})

test('practice modes respect case order, targeted filters, original IDs and retries',()=>{
  const study=bank.studies[1]
  assert.deepEqual(makeSession(bank,empty,{mode:'case',study:study.id}).items.map(i=>i.id),study.ids)
  assert.ok(choicePool(bank,empty,{mode:'quiz'}).every(q=>!q.study))
  const pool=choicePool(bank,empty,{mode:'quiz',kind:'match',filter:'1'})
  assert.ok(pool.length&&pool.every(q=>q.kind==='match'&&q.th.startsWith('1.')))
  assert.equal(choicePool(bank,empty,{mode:'quiz',level:'core'}).length,190)
  assert.equal(choicePool(bank,empty,{mode:'quiz',level:'challenge'}).length,95)
  const harder=choicePool(bank,empty,{filter:'3.4',level:'challenge',unseen:true})
  assert.equal(harder.length,5)
  assert.ok(harder.every(q=>q.level==='challenge'&&q.th==='3.4'))
  const subset=choicePool(bank,empty,{topic:harder[0].t,filter:'3.4',level:'challenge'})
  assert.ok(subset.length>0&&subset.length<5)
  const mock=makeSession(bank,empty,{mode:'mock'})
  assert.ok(mock.items.every(i=>!bank.byId[i.id].study))
  const keys=study.ids.slice(1,3)
  for(const key of keys) {
    const saved=makeSession(bank,{...empty,saved:[key]},{mode:'saved',count:5})
    assert.equal(saved.items[0].id,key)
  }
  assert.deepEqual(makeSession(bank,empty,{mode:'retry',ids:keys}).items.map(i=>i.id),keys)
  assert.equal(makeSession(bank,empty,{mode:'case',study:'absent'}),null)
})

test('old question state never loads into a new session and unrelated study progress survives',()=>{
  const legacy={...empty,days:{'2026-12-17':9},name:'Jo',learned:['3.4'],rate:1.5,goal:15,
    active:{items:[{id:'old:1'}]},history:[{items:[{id:'old:2'}]}],saved:['old:3'],records:{'old:3':{right:false}}}
  const clean=restorePractice(bank,legacy)
  assert.deepEqual(clean,{...legacy,records:{},active:null,history:[],saved:[]})
  const active=makeSession(bank,empty,{mode:'quiz',count:10})
  assert.deepEqual(restorePractice(bank,{...clean,active}).active,active)
  assert.ok(legacy.active)
})
