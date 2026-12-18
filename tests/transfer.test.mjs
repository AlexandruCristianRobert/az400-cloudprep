import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {grade,complete,makeSession} from '../src/engine.mjs'
import {exportProgress,maxBytes,previewProgress,readProgress} from '../src/study/transfer/progress.mjs'

const load=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)))
const bank=load('bank')
bank.byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
bank.lessons=Object.fromEntries(load('lessons').map(l=>[l.theme,l]))
const empty={records:{},days:{},learned:[],oral:{},saved:[],history:[]}
const now=new Date(2025,9,10,12).getTime()
const [a,b]=bank.questions
const item=q=>({id:q.id,order:q.o.map((_,i)=>i),selected:q.a})
const practice=grade(empty,[{...item(a),unsure:true},item(b)],bank,now)
const source={...practice,saved:[a.id,b.id],learned:['3.4'],oral:{'3.4-0':now,'3.4-1':-1},
  fieldwork:{'3.4':{solved:true,last:2},'1.1':{solved:false}},
  studyLog:{'check:3.4':{start:now,count:3,score:2},'case:harbor':{start:now,count:6,score:4}},
  workshops:{triggers:{solved:true,runs:7},conditions:{runs:2}},
  simulations:{factory:{index:1,0:{solved:true},1:{solved:true},2:{solved:false}}}}
const roundTrip=state=>readProgress(bank,exportProgress(bank,state))

test('typed condition credit travels without the expression or draft',()=>{
  const file=roundTrip({...empty,workshops:{'write-guard':{solved:true,input:'example only'},'write-report':{input:'message'}}})
  assert.deepEqual(file.workshops,['write-guard'])
  assert.ok(!JSON.stringify(file).includes('example only'))
  const saved={...empty,workshops:{'write-guard':{input:'local draft'}}}
  assert.deepEqual(previewProgress(saved,file).patch.workshops['write-guard'],{input:'local draft',solved:true})
})

test('only earned progress travels, with no identity, sessions, calendar, notes or arbitrary drafts',()=>{
  const secret='private-marker'
  const state={...source,name:secret,rate:1.5,goal:13,exam:'2026-12-31',plan:{since:secret},
    notes:{[a.id]:secret},active:{deadline:123,title:secret},history:[{title:secret}],labs:[secret],
    studyLog:{...source.studyLog,'mixed:2026-12-17':{day:secret}},assignments:{today:secret},
    records:{...source.records,[a.id]:{...source.records[a.id],note:secret,
      example:{...source.records[a.id].example,url:secret}}},
    simulations:{...source.simulations,server:{0:{solved:true,draft:secret,result:{message:secret}}}}}
  const file=exportProgress(bank,state)
  assert.ok(!file.includes(secret))
  const data=readProgress(bank,file)
  const {patch,summary,skipped}=previewProgress(empty,data)
  assert.equal(skipped,0)
  assert.deepEqual(summary,{'Question records':2,'Voice self-checks':2,'Lessons read':1,Bookmarks:2,
    'Guided cases':1,'Independent checks':1,'Practice cases':1,Workshops:1,'Simulation challenges':3})
  assert.deepEqual(patch,{records:JSON.parse(JSON.stringify(source.records)),saved:source.saved,learned:source.learned,
    oral:source.oral,fieldwork:{'3.4':{solved:true}},workshops:{triggers:{solved:true}},
    studyLog:{'check:3.4':{count:3,score:2},'case:harbor':{count:6,score:4}},
    simulations:{factory:{0:{solved:true},1:{solved:true}},server:{0:{solved:true}}}})
})

test('preview is read-only, preserves conflicts and drafts, and applying twice adds nothing',()=>{
  const local={...grade(empty,[item(a)],bank,now),saved:[b.id],oral:{'3.4-1':now},learned:['1.1'],
    goal:51,name:'Local',plan:{minutes:30},active:{title:'Keep'},history:[{title:'Keep'}],notes:{[a.id]:'Keep'},
    studyLog:{'check:3.4':{start:42,count:3,score:1}},fieldwork:{'3.4':{last:1,index:2}},
    workshops:{triggers:{edit:1}},simulations:{factory:{index:2,0:{draft:{keep:true}},1:{solved:true,result:{ok:true}}}}}
  const original=structuredClone(local)
  const data=roundTrip(source)
  const plan=previewProgress(local,data)
  assert.deepEqual(local,original)
  assert.equal(plan.skipped,5)
  const next={...local,...plan.patch}
  for(const key of ['goal','name','plan','active','history','notes','days']) assert.deepEqual(next[key],local[key])
  assert.deepEqual(next.records[a.id],local.records[a.id])
  assert.equal(next.records[b.id].right,true)
  assert.deepEqual(next.saved,[b.id,a.id])
  assert.deepEqual(next.learned,['1.1','3.4'])
  assert.equal(next.oral['3.4-1'],now)
  assert.deepEqual(next.studyLog['check:3.4'],local.studyLog['check:3.4'])
  assert.deepEqual(next.fieldwork['3.4'],{last:1,index:2,solved:true})
  assert.deepEqual(next.workshops.triggers,{edit:1,solved:true})
  assert.deepEqual(next.simulations.factory,{...local.simulations.factory,0:{solved:true,draft:{keep:true}}})
  assert.deepEqual(previewProgress(next,data),{patch:{},summary:{},skipped:13})
})

test('case practice started outside the plan can transfer its earned score without session details',()=>{
  const session=makeSession(bank,empty,{mode:'case',study:'rail'},now)
  assert.deepEqual(roundTrip(complete(empty,session,bank,now)).cases,{})
  session.items[0].selected=bank.byId[session.items[0].id].a
  const finished=complete(empty,session,bank,now)
  const data=roundTrip(finished)
  assert.deepEqual(data.cases,{rail:{score:1,count:6}})
  assert.deepEqual(previewProgress(finished,data).patch,{})
})

test('a full bank of review examples fits, including partial matches and older answer records',()=>{
  const items=bank.questions.map(q=>({...item(q),unsure:true,
    selected:q.kind==='match'?[null,...q.a.slice(1)]:q.a}))
  const state=grade(empty,items,bank,now)
  state.records[a.id]={right:true,level:1,tries:1,hits:1,day:'2025-10-10',due:'2025-10-11'}
  const data=roundTrip(state)
  assert.deepEqual(data.records,state.records)
  assert.ok(Buffer.byteLength(JSON.stringify(data))<maxBytes)
})

test('a bad file fails as a whole before preview, including oversized, foreign and malformed data',()=>{
  const valid=roundTrip(source)
  for(const text of ['','{','null','[]',JSON.stringify(source),' '.repeat(maxBytes)+JSON.stringify(valid)]) {
    assert.throws(()=>readProgress(bank,text))
  }
  const record=valid.records[a.id]
  const badRecord=changes=>({records:{[a.id]:{...record,...changes}}})
  const badExample=changes=>badRecord({example:{...record.example,...changes}})
  for(const corrupt of [
    {format:'future'},{active:{}},{notes:{}},{history:[]},{saved:['unknown']},{saved:[a.id,a.id]},
    {learned:['constructor']},{oral:{'3.4-999':-1}},{oral:{'3.4-0':'1'}},{workshops:['https://example.test']},
    {challenges:['factory:99']},{fieldwork:[['3.4']]},{checks:{'9.1':{score:3,count:3}}},
    {checks:{'3.4':{count:3,score:4}}},{cases:{harbor:{score:2,count:3}}},
    {records:{constructor:record}},{records:{['__proto__']:record}},badRecord({url:'https://example.test'}),
    badRecord({day:'2025-02-29'}),badRecord({due:'2099-01-01'}),badRecord({right:'false'}),badRecord({level:6}),
    badRecord({hits:2}),badRecord({firstRight:false}),badRecord({retained:50}),badRecord({unsure:1}),
    badExample({order:[0,0,1,2]}),badExample({selected:[0,1]}),
    badExample({selected:[-1]}),badExample({selected:[null]}),badExample({selected:[0,0]}),
  ]) assert.throws(()=>readProgress(bank,JSON.stringify({...valid,...corrupt})),JSON.stringify(corrupt))
  assert.deepEqual(previewProgress(empty,roundTrip(empty)).patch,{})
})
