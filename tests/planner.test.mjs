import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import bank from '../public/data/bank.json' with {type:'json'}
import lessons from '../public/data/lessons.json' with {type:'json'}
import {simulations} from '../src/practice/simulations.mjs'
import {workshops} from '../src/study/workshop/catalog.mjs'
import {calendar,agenda,initializePlan,shift,mixed,checkSet,labDone,queue,evidence,priorities,budgets,dayAssignments} from '../src/study/planner.mjs'
import {themes,diagnostic} from '../src/study/course.mjs'
import targets from '../study/labs.json' with {type:'json'}
import {makeSession} from '../src/engine.mjs'

const by=(rows,key='id')=>Object.fromEntries(rows.map(row=>[row[key],row]))
Object.assign(bank,{byId:by(bank.questions),topics:by(bank.themes),lessons:by(lessons,'theme'),caseById:by(bank.studies)})
const day='2026-12-18'
const empty={learned:[],records:{},history:[],saved:[],days:{}}
const state=initializePlan(empty,day)
const schedule=calendar(state,day)
const app={state,bank,workshops,simulations}
test('December plan reserves exam day, carries every topic, every workshop and each simulation',()=>{
  assert.equal(state.exam,'2026-12-31')
  assert.equal(state.plan.minutes,180)
  assert.equal(schedule.left,13)
  assert.equal(schedule.days.at(-1).date,'2026-12-30')
  assert.deepEqual(schedule.days.map(d=>d.id).slice(-3),['mock','repair','final'])
  assert.deepEqual(new Set(schedule.days.flatMap(d=>d.topics)),new Set(bank.themes.map(t=>t.id)))
  assert.deepEqual(new Set(themes),new Set(Object.keys(targets)))
  const tasks=schedule.days.flatMap(d=>agenda(app,schedule,d).tasks)
  for(const w of workshops) assert.ok(tasks.some(t=>t.key==='workshop:'+w.id),w.id)
  for(const s of simulations) assert.ok(tasks.some(t=>t.key==='sim:'+s.id),s.id)
  assert.ok(tasks.some(t=>t.kind==='mock'))
  assert.ok(agenda(app,schedule,schedule.days.at(-1)).total<=45)
  assert.equal(agenda(app,schedule).next.key,'baseline:'+day)
  assert.equal(agenda(app,schedule).tasks[1].key,'topic:3.4')
  assert.equal(calendar(state,state.exam).status,'exam')
  assert.equal(calendar(state,'2027-01-01').status,'past')
  assert.equal(initializePlan(empty,'2027-01-01').exam,'')
  assert.equal(initializePlan({...state,exam:''},day).exam,'')
  assert.equal(initializePlan({...empty,exam:'2026-12-24'},day).exam,'2026-12-24')
})

test('a late learner only gets one catch-up task and the completed slot stays put',()=>{
  const date='2026-12-27'
  const s=calendar(state,date)
  const pin=dayAssignments(bank,state,s)
  const learner={...state,assignments:{[date]:pin}}
  const tasks=()=>agenda({...app,state:learner},s).tasks
  assert.equal(tasks().filter(t=>t.carry).length,1)
  assert.equal(pin.carry,'3.4')
  learner.fieldwork={'3.4':{solved:true}}
  learner.studyLog={'check:3.4':{score:3,count:3,day:date}}
  assert.equal(tasks().find(t=>t.carry)?.done,true)
  assert.equal(tasks().find(t=>t.carry)?.topic,'3.4')
})

test('one compressed day leaves the rest of the calendar and completed diagnostic scores intact',()=>{
  const person={...state,dailyMinutes:{[day]:30,'2026-12-30':240},studyLog:{['baseline:'+day]:{score:8,count:10}}}
  const previous=agenda({...app,state:person},schedule)
  assert.equal(previous.budget,30)
  assert.equal(previous.next.key,'topic:3.4')
  const diagnostic=previous.optional.find(t=>t.key==='baseline:'+day)
  assert.equal(diagnostic.done,true)
  assert.equal(diagnostic.time,20)
  assert.equal(agenda({...app,state:person},schedule,schedule.days[1]).budget,180)
  assert.equal(agenda({...app,state:person},schedule,schedule.days.at(-1)).budget,45)
})

test('earlier days do not inherit today’s due queue, and mixed practice includes due and fresh work',()=>{
  const date='2026-12-22'
  const records=Object.fromEntries(diagnostic.map(id=>[id,{day,due:date,right:true}]))
  const learner={...state,records}
  const s=calendar(learner,date)
  const session=agenda({...app,state:learner},s,s.days[0])
  assert.ok(!session.tasks.some(task=>task.key.startsWith('review:')))
  const ids=mixed(bank,learner,10,false,date)
  assert.equal(ids.filter(id=>records[id]).length,6)
  assert.equal(new Set(ids).size,10)
  const saved=dayAssignments(bank,learner,s)
  learner.assignments={[date]:saved}
  learner.records={}
  assert.equal(agenda({...app,state:learner},s).tasks.find(t=>t.key==='review:'+date)?.session.ids.length,10)
})

test('short plans reserve a lesson or timed mock and long plans offer the assessment once',()=>{
  const records=Object.fromEntries(diagnostic.map(id=>[id,{day,due:day,right:true}]))
  for(const [minutes,when,kind] of [[30,'2026-12-19','lesson'],[90,'2026-12-28','mock']]) {
    const person={...state,records,plan:{...state.plan,minutes}}
    const s=calendar(person,when)
    assert.ok(agenda({...app,state:person},s).tasks.some(t=>t.kind===kind))
  }
  const extended=calendar({...state,exam:'2027-01-31'},day)
  assert.equal(extended.days.filter(d=>d.id==='repair').length,1)
})
test('practice starts on real questions, five of ten are on pipelines and fresh variants rotate',()=>{
  const ids=mixed(bank,state,10,true)
  assert.deepEqual(new Set(ids),new Set(diagnostic))
  assert.equal(ids.filter(id=>bank.byId[id].th.startsWith('3.')).length,5)
  const records=Object.fromEntries(ids.map(id=>[id,{day,due:'2026-12-19',right:true}]))
  assert.ok(mixed(bank,{...state,records},10,true).every(id=>!records[id]))
  for(const d of schedule.days) for(const t of agenda(app,schedule,d).tasks) {
    if(t.session&&!t.preview) {
      const session=makeSession(bank,state,t.session)
      assert.ok(session?.items.length,t.key)
      assert.ok(session.pathKey)
    }
  }
  for(const th of themes) {
    const session=makeSession(bank,state,checkSet(bank,state,th,[]))
    assert.equal(session.items.length,3)
    assert.ok(session.items.every(x=>bank.byId[x.id].th===th))
  }
})
test('a range of dates, including local time changes, keeps a bounded day and an optional path',()=>{
  for(const span of [1,2,3,4,5,7,9,10,11,12,13,14,30,44]) for(const minutes of budgets) {
    const plan={since:day,minutes,focus:span%2?'balanced':'pipelines'}
    const person={...state,plan,exam:shift(day,span)}
    const s=calendar(person,day)
    assert.equal(s.days.length,span)
    assert.deepEqual(new Set(s.days.flatMap(d=>d.topics)),new Set(themes))
    for(const d of s.days) {
      const a=agenda({...app,state:person},s,d)
      assert.ok(a.total<=minutes)
      assert.deepEqual(a.blocks.flatMap(b=>b.tasks),a.tasks)
      assert.equal(a.blocks.reduce((n,b)=>n+b.time,0),a.total)
      assert.ok(a.blocks.every(b=>b.tasks.length&&b.time>0))
      assert.ok(a.elapsed<=a.budget)
      assert.ok(a.blocks.every(b=>b.tasks.length===1||!b.tasks.some(t=>t.kind==='mock')))
      assert.ok(a.next)
      const list=[...a.tasks,...a.optional].map(t=>t.key)
      assert.equal(new Set(list).size,list.length)
    }
  }
  const open=calendar({...state,exam:''},shift(day,39))
  assert.equal(open.status,'open')
  assert.equal(open.today.date,shift(day,39))
  assert.equal(shift('2026-10-25',1),'2026-10-26')
  assert.equal(shift('2026-03-29',1),'2026-03-30')
})

test('plan offers natural stopping points without interrupting the mock or splitting the two YAML experiments',()=>{
  const first=agenda(app,schedule)
  assert.equal(first.blocks.length,3)
  assert.equal(first.elapsed-first.total,10)
  assert.ok(first.blocks[1].tasks.some(t=>t.key==='workshop:conditions'))
  assert.ok(first.blocks[1].tasks.some(t=>t.key==='workshop:dependencies'))
  const date='2026-12-28'
  const learner={...state,records:{[diagnostic[0]]:{right:false,day,due:date}}}
  const mock=agenda({...app,state:learner},calendar(learner,date))
  assert.equal(mock.next.kind,'mock')
  assert.equal(mock.blocks[0].time,80)
  assert.equal(mock.blocks[0].tasks.length,1)
  assert.equal(mock.blocks[1].tasks[0].key,'review:'+date)
})
test('read notes, applying, retrieving and successful checks on later days are separate',()=>{
  const user={...state,learned:['3.4'],studyLog:{'baseline:2026-12-18':{score:5,count:10}}}
  const today=()=>agenda({...app,state:user},schedule)
  assert.equal(today().next.key,'topic:3.4')
  user.fieldwork={'3.4':{solved:true}}
  assert.equal(today().next.href,'#/study/3.4/check')
  user.studyLog['check:3.4']={score:2,count:3}
  assert.equal(today().next.key,'workshop:dependencies')
  assert.equal(evidence(bank,user)['3.4'].retained,0)
  user.workshops={dependencies:{solved:true}}
  assert.equal(today().next.key,'workshop:conditions')
})
test('prioritize earlier mistakes and cap review work, including after a missed day',()=>{
  const ids=bank.questions.filter(q=>q.th==='4.3').map(q=>q.id)
  const records=Object.fromEntries(ids.map(id=>[id,{day,due:day,right:false}]))
  const tomorrow=shift(day,1)
  records[ids[0]].day=tomorrow
  const user={...state,records}
  const s=calendar(user,tomorrow)
  const a=agenda({...app,state:user},s)
  assert.equal(queue(bank,user,tomorrow).at(-1),ids[0])
  assert.equal(priorities(bank,user)[0].id,'4.3')
  assert.equal(a.next.session.ids.length,12)
  assert.ok(a.tasks.some(t=>t.key==='topic:3.4'&&t.carry))
  assert.ok(a.total<=180)
})
test('every lab shortcut points at real exercises and requires at least one solved exercise',()=>{
  const sources=new Map()
  const labs=Object.values(targets).flat()
  for(const lab of labs) {
    if(!sources.has(lab.slug)) {
      const html=readFileSync('public/labs/'+lab.slug+'.html','utf8')
      assert.ok(html.includes('requestedModule'))
      const script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
      const logic=lab.slug==='bicep'?script.split('const store = {')[0]:script
      const rows=runInNewContext(logic+'\n;typeof MODULES==="undefined"?LESSONS.map((l,i)=>[i]):MODULES.map(m=>m.exercises.map(e=>e.id))',{},
        {timeout:2000,contextCodeGeneration:{strings:false,wasm:false}})
      sources.set(lab.slug,JSON.parse(JSON.stringify(rows)))
    }
    const ids=sources.get(lab.slug)[lab.index]
    assert.deepEqual(lab.exercises,ids)
    assert.equal(labDone([{slug:lab.slug,completed:[]}],lab),false)
    assert.equal(labDone([{slug:lab.slug,completed:[ids[0]]}],lab),true)
  }
  assert.equal(labs.length,59)
  assert.equal(sources.size,20)
})
