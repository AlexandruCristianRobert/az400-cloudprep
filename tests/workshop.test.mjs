import test from 'node:test'
import assert from 'node:assert/strict'
import {workshops} from '../src/study/workshop/catalog.mjs'
import {changeWorkshop,simulate,workshopProgress} from '../src/study/workshop/model.mjs'

const byId=Object.fromEntries(workshops.map(w=>[w.id,w]))
const outcomes=(id,index)=>simulate(byId[id],index).map(row=>row.actual)

test('every workshop has one working repair, a broken starter, distinct inputs and an explanation for every result',()=>{
  assert.equal(Object.keys(byId).length,workshops.length)
  assert.deepEqual(new Set(workshops.map(w=>w.theme)),new Set(['3.4','3.5','3.6']))
  for(const w of workshops) {
    assert.ok(w.description && w.title && w.minutes && w.task && w.question && w.hint && w.transfer)
    assert.ok(w.example.yaml && w.example.why)
    assert.ok(w.sources.length && w.sources.every(([,url])=>['learn.microsoft.com','docs.github.com'].includes(new URL(url).hostname)))
    for (const [,url] of w.sources) {
      if(/\/(tasks|yaml-schema)\//.test(url)) assert.equal(new URL(url).searchParams.get('view'),'azure-pipelines')
    }
    assert.ok(w.events.length>=3 && w.edits.length>=3)
    assert.equal(new Set(w.events.map(e=>e.label)).size,w.events.length)
    assert.equal(new Set(w.edits.map(p=>p.yaml)).size,w.edits.length)
    assert.equal(new Set(w.edits.map((_,i)=>JSON.stringify(outcomes(w.id,i)))).size,w.edits.length,w.id)
    assert.equal(w.answers.filter(a=>a.correct).length,1)
    assert.ok(w.answers.every(a=>a.why.length>25))
    assert.ok(w.outcomes.includes(simulate(w,0)[0].actual))
    assert.ok(!simulate(w,0)[0].pass)
    assert.equal(w.edits.filter((_,i)=>simulate(w,i).every(r=>r.pass)).length,1,w.id)
    for(let i=0;i<w.edits.length;i++) {
      for(const row of simulate(w,i)) assert.ok(row.actual && row.why.length>25)
    }
  }
})

test('Azure Repos paths match case and branches, automatic PR policy is independent of CI',()=>{
  assert.deepEqual(outcomes('triggers',0),['Idle','Idle','Idle','Build'])
  assert.deepEqual(outcomes('triggers',1),['Build','Idle','Build','Build'])
  assert.deepEqual(outcomes('triggers',2),['Build','Idle','Idle','Build'])
})

test('stage timing can hide a missing dependency and a branch guard can lose the success check',()=>{
  assert.deepEqual(outcomes('dependencies',3),['At 6 min','Skip','At 6 min'])
  assert.deepEqual(outcomes('dependencies',2),['At 0 min','At 0 min','At 0 min'])
  assert.deepEqual(outcomes('dependencies',1),['At 6 min','Skip','Skip'])
  assert.deepEqual(outcomes('conditions',0),['Release','Release','Skip','Skip'])
  assert.deepEqual(outcomes('conditions',2),['Release','Release','Release','Skip'])
  assert.deepEqual(outcomes('conditions',3),['Skip','Release','Skip','Skip'])
})

test('template snapshots differ from later task inputs, and checks apply at the stage boundary',()=>{
  assert.deepEqual(outcomes('expressions',0),['draft','draft','draft'])
  assert.deepEqual(outcomes('expressions',1),['v42','v91','v105'])
  assert.deepEqual(outcomes('checks',0),Array(3).fill('Ask before tests'))
  assert.deepEqual(outcomes('checks',1),Array(3).fill('Ask in parallel'))
  assert.deepEqual(outcomes('checks',2),['No request','Ask after tests','Ask after tests'])
  assert.deepEqual(simulate(byId.checks,2).map(row=>row.effect),['Ship blocked','Ship runs','Ship blocked'])
  assert.equal(simulate(byId.checks,1)[0].effect,'Ship runs')
  assert.match(simulate(byId.checks,2)[2].why,/Rejection/)
})

test('GitHub needs recognizes both predecessors and rejects the Azure-only key',()=>{
  assert.deepEqual(outcomes('actions',0),Array(3).fill('Invalid key'))
  assert.deepEqual(outcomes('actions',1),['Release','Release','Skip'])
  assert.deepEqual(outcomes('actions',3),['Release','Skip','Skip'])
})

test('canary gate compares candidate requests only, including the boundary and values outside the examples',()=>{
  const w=byId.canary
  for(const errors of [0,1,4,5,6,9,500]) for(const stable of [0,1,9500]) {
    assert.equal(w.run({errors,stable},w.edits[1]).actual,errors<5?'Advance':'Stop')
  }
  assert.deepEqual(outcomes('canary',0),['Advance','Advance','Advance','Stop'])
  assert.deepEqual(outcomes('canary',2),['Stop','Advance','Advance','Stop'])
  assert.deepEqual(outcomes('canary',3),Array(4).fill('Advance'))
})

test('slot settings can stay local to each slot or travel with the content',()=>{
  assert.equal(byId.slots.input,'Before swap\nProduction = live\nStaging = test')
  assert.deepEqual(outcomes('slots',0),['test','test','live','qa'])
  assert.deepEqual(outcomes('slots',2),['live','test','qa','live'])
  assert.deepEqual(outcomes('slots',3),['live','test','test','live'])
  const w=byId.slots
  assert.equal(w.run({swap:true,target:'sandbox'},w.edits[2]).actual,'sandbox')
})

test('a prediction, a tested change and a correct interpretation are required for completion',()=>{
  for(const w of workshops) {
    const fix=w.edits.findIndex((_,i)=>simulate(w,i).every(row=>row.pass))
    const answer=w.answers.findIndex(a=>a.correct)
    let saved
    const act=(action,index)=>{
      saved=JSON.parse(JSON.stringify(changeWorkshop(w,saved,action,index)))
      return workshopProgress(w,saved)
    }
    assert.equal(act('run').runs,0)
    assert.equal(act('edit',fix).edit,0)
    act('predict',0)
    assert.equal(act('run').runs,1)
    assert.equal(act('run').runs,1)
    assert.equal(act('predict',1).prediction,0)
    assert.equal(act('edit',fix).passed,false)
    assert.deepEqual(workshopProgress(w,saved).rows,simulate(w,0))
    assert.equal(act('answer',answer).solved,false)
    assert.equal(act('run').passed,true)
    assert.equal(act('answer',(answer+1)%w.answers.length).solved,false)
    assert.equal(act('answer',answer).done,true)
    assert.equal(saved.solved,true)
    assert.equal(act('replay').done,false)
    assert.equal(saved.solved,true)
  }
})

test('out-of-range saved values never select a patch or reveal a result',()=>{
  const p=workshopProgress(byId.slots,{last:100,edit:-1,prediction:'0',answer:0})
  assert.equal(p.edit,0)
  assert.equal(p.done,false)
  assert.deepEqual(p.rows,[])
})

test('timeline uses the last executed dependency list and preserves zero starts and blocked releases',()=>{
  const snapshots=index=>simulate(byId.dependencies,index).map(row=>[row.trace.time,row.trace.expected])
  assert.deepEqual(snapshots(0),[[2,6],[2,null],[null,null]])
  assert.deepEqual(snapshots(1),[[6,6],[null,null],[null,null]])
  assert.deepEqual(snapshots(2),[[0,6],[0,null],[0,null]])
  assert.deepEqual(snapshots(3),[[6,6],[null,null],[6,null]])
  const pending=workshopProgress(byId.dependencies,{prediction:1,last:0,edit:1})
  assert.deepEqual(pending.rows[1].trace.stages,[
    {name:'Unit',end:2,failed:false,required:true},
    {name:'Contract',end:6,failed:true,required:false}
  ])
})

test('condition traces distinguish ignored inputs, success only, AND and OR on a failed main build',()=>{
  const traces=byId.conditions.edits.map((_,i)=>simulate(byId.conditions,i)[0].trace)
  assert.deepEqual(traces.map(t=>t.conclusion),['true → Release','false → Skip','or(false, true) → Release','and(false, true) → Skip'])
  assert.deepEqual(traces[0].rows,[['succeeded()','false','Ignored'],['On main','true','Yes']])
  assert.deepEqual(traces[1].rows,[['succeeded()','false','Yes'],['On main','true','Ignored']])
})

test('execution traces follow policy, variable timing, stage approvals, GitHub jobs, population and slot',()=>{
  const trace=(id,i=0,e=0)=>simulate(byId[id],i)[e].trace
  assert.equal(trace('triggers').rows[1][2],'No')
  assert.equal(trace('triggers',0,3).conclusion,'Branch policy → Build')
  assert.deepEqual(trace('expressions').rows[2],['Step 2','v42','draft'])
  assert.deepEqual(trace('expressions',1).rows[2],['Step 2','v42','v42'])
  assert.deepEqual(trace('checks',0,2).rows[1],['2','Verify','Blocked'])
  assert.deepEqual(trace('checks',2,0).rows[1],['2','Approval','No request'])
  assert.equal(trace('actions').conclusion,'No jobs run')
  assert.deepEqual(trace('actions',1,1).rows[1],['scan','Failed','No'])
  assert.deepEqual(trace('canary'),{kind:'rates',inclusive:false,measured:0.3,candidate:4})
  assert.deepEqual(trace('canary',2,1),{kind:'rates',inclusive:true,measured:1,candidate:1})
  assert.deepEqual(trace('slots').rows,[['Production','live','test'],['Staging','test','live']])
  assert.deepEqual(trace('slots',2,2).rows,[['Production','live','live'],['Staging','qa','qa']])
  for(const w of workshops) {
    for(let i=0;i<w.edits.length;i++) {
      for(const row of simulate(w,i)) {
        const t=row.trace
        assert.ok(['timeline','table','rates'].includes(t.kind))
        if(t.kind==='table') assert.ok(t.rows.every(cells=>cells.length===t.headings.length&&cells.every(Boolean)))
      }
    }
  }
})
