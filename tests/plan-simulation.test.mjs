import {test} from 'node:test'
import assert from 'node:assert/strict'
import bank from '../public/data/bank.json' with {type:'json'}
import lessons from '../public/data/lessons.json' with {type:'json'}
import guides from '../study/guides/index.mjs'
import {simulations} from '../src/practice/simulations.mjs'
import {workshops} from '../src/study/workshop/catalog.mjs'
import {agenda,calendar,initializePlan,dayAssignments,checkSet,shift,queue,evidence} from '../src/study/planner.mjs'
import {makeSession,complete} from '../src/engine.mjs'
import targets from '../study/labs.json' with {type:'json'}

const by=(rows,key='id')=>Object.fromEntries(rows.map(row=>[row[key],row]))
Object.assign(bank,{byId:by(bank.questions),topics:by(bank.themes),lessons:by(lessons,'theme'),caseById:by(bank.studies)})
const day='2026-12-18'
function trial({weak=false,skip=[],minutes=180}={}) {
  let state=initializePlan({records:{},history:[],saved:[],learned:[],days:{},assignments:{},workshops:{},simulations:{},fieldwork:{}},day)
  state.plan.minutes=minutes
  const labs=[...new Set(Object.values(targets).flat().map(x=>x.slug))].map(slug=>({slug,completed:[]}))
  let serial=0
  const days=[]
  for(let i=0;i<13;i++) {
    if(skip.includes(i)) continue
    const date=shift(day,i)
    const schedule=calendar(state,date)
    state.assignments[date]=dayAssignments(bank,state,schedule)
    const now=Date.parse(date+'T12:00:00')
    const get=()=>agenda({bank,state,labs,workshops,simulations},schedule)
    const completeSet=cfg=>{
      const s=makeSession(bank,state,cfg,now+(++serial)*1000)
      assert.ok(s,cfg.pathKey)
      for(const [index,item] of s.items.entries()) {
        const q=bank.byId[item.id]
        const missed=weak&&q.th.startsWith('3.')&&index%3===0&&!state.records[q.id]
        item.selected=missed?[-1]:q.a
        if(weak&&index===2&&!state.records[q.id]) item.unsure=true
      }
      state=complete(state,s,bank,s.start+100)
    }
    const seen=new Set()
    let time=0
    const overdue=queue(bank,state,date).length
    while(get().next) {
      const t=get().next
      assert.ok(!seen.has(t.key),'Repeated task '+date+' '+t.key)
      time+=t.time
      seen.add(t.key)
      if(t.session) completeSet(t.session)
      else if(t.kind==='lesson') {
        state.fieldwork[t.topic]={solved:true}
        completeSet(checkSet(bank,state,t.topic,guides[t.topic].transfer))
      } else if(t.kind==='workshop') state.workshops[t.key.split(':')[1]]={solved:true}
      else if(t.kind==='sim') {
        const id=t.key.split(':')[1]
        state.simulations[id]=simulations.find(s=>s.id===id).levels.map(()=>({solved:true}))
      } else if(t.kind==='lab') {
        const [,slug,index]=t.key.split(':')
        const target=targets[t.topic].find(x=>x.slug===slug&&x.index===+index)
        labs.find(l=>l.slug===slug).completed.push(target.exercises[0])
      } else if(['outside','reflect'].includes(t.kind)) {
        state.studyLog={...state.studyLog,[t.key]:{day:date}}
      } else throw Error('Unsupported activity '+t.key)
    }
    assert.ok(time<=minutes,'Time overrun '+date+' '+time)
    assert.equal(get().finished,get().tasks.length,date)
    days.push({date,time,overdue,left:queue(bank,state,date).length,questions:state.days[date]||0})
  }
  if(process.env.PLAN_TRACE) console.table(days)
  const topics=Object.values(evidence(bank,state))
  return {topics,state,days}
}
test('13 complete days cover every case, workshop and independent check and include delayed retrieval',()=>{
  const {topics,state,days}=trial()
  assert.equal(days.length,13)
  assert.ok(topics.every(t=>t.ready))
  assert.equal(Object.keys(state.workshops).length,12)
  assert.equal(Object.keys(state.simulations).length,6)
  assert.ok(Object.values(state.studyLog).some(l=>l.count===40))
  assert.ok(days.at(-1).time<=45)
  assert.ok(topics.reduce((n,t)=>n+t.retained,0)>40)
})
test('weak pipelines, missed days and shorter budgets never turn into an endless agenda',()=>{
  for(const minutes of [30,45,60,90,120,180]) {
    const {days,state}=trial({weak:true,skip:[2,4,5],minutes})
    assert.equal(days.length,10)
    if(minutes>=90) assert.ok(state.studyLog['mock:2026-12-28'])
  }
})
