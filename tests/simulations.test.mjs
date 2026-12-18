import test from 'node:test'
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {simulations,pipeline,planBuild,release,assessRollout,routeTraffic,logs,samples,queryFields,parseQuery,toQuery,runQuery,checks} from '../src/practice/simulations.mjs'

test('every simulation has art, a guiding lesson, three tasks and a reference',()=>{
  for(const sim of simulations) {
    assert.equal(sim.levels.length,3)
    assert.ok(sim.reference&&sim.theme)
    assert.ok(statSync(new URL('../public/practice/'+sim.id+'.webp',import.meta.url)).size>50000)
    for(const level of sim.levels) assert.ok(level.name&&level.hint&&level.goal)
  }
})
test('all build configurations respect resource limits, precedence and real dependencies',()=>{
  for(const level of pipeline.levels) {
    assert.ok(planBuild(level,level.start).issues.length)
    let solutions=0
    for(const slots of [1,2,3]) for(const serial of [false,true]) for(const scanAfter of [false,true]) {
      for(let bits=0;bits<8;bits++) {
        const gates=checks.filter((_,i)=>bits&(1<<i))
        const plan=planBuild(level,{slots,serial,scanAfter,gates})
        const byName=Object.fromEntries(plan.jobs.map(j=>[j.name,j]))
        assert.equal(plan.jobs.length,5)
        for(const [i,job] of plan.jobs.entries()){
          assert.equal(job.end-job.start,level.minutes[i])
          assert.ok(job.agent>=1&&job.agent<=slots)
          for(const parent of job.needs) assert.ok(byName[parent].end<=job.start)
          for(const other of plan.jobs) if(other!==job&&other.agent===job.agent) {
            assert.ok(other.start>=job.end||job.start>=other.end)
          }
        }
        const allRequired=gates.includes('Scan')&&(scanAfter||gates.includes('Integration'))&&(serial||gates.includes('Unit'))
        const valid=allRequired&&(!level.requireScanAfter||scanAfter)&&slots<=level.slots&&plan.elapsed<=level.limit
        assert.equal(plan.issues.length===0,valid)
        if(valid) solutions++
      }
    }
    assert.ok(solutions>0,level.name)
  }
})
test('canaries cannot skip stages, ignore guardrails or advance with too little evidence',()=>{
  const paths=[[5,25,100],[5,25,0],[5,5,25,0]]
  release.levels.forEach((level,i)=>{
    let windows=[]
    for(const [n,share] of paths[i].entries()) {
      assert.equal(assessRollout(level,windows).next,share)
      for(const other of [0,5,25,100].filter(v=>v!==share)) {
        const wrong=routeTraffic(level,windows,other)
        assert.ok(wrong.error)
        assert.deepEqual(wrong.windows,windows)
      }
      const result=routeTraffic(level,windows,share)
      assert.equal(!!result.finished,n===paths[i].length-1)
      windows=result.windows
    }
    assert.equal(windows.length,paths[i].length-1)
  })
  assert.equal(assessRollout(release.levels[0],[{share:5,count:500,failures:5,p95:500}]).next,0)
  assert.equal(assessRollout(release.levels[0],[{share:5,count:500,failures:4,p95:500}]).next,25)
})
test('query builder and editor agree for every supported combination',()=>{
  const {minutes,status,aggregate,group}=queryFields
  for(const m of minutes) for(const s of status) for(const a of aggregate) for(const g of group) {
    const query={minutes:m,status:s,aggregate:a,group:g}
    assert.deepEqual(parseQuery(toQuery(query)),query)
    assert.ok(runQuery(query).selected.length<=samples.length)
  }
  assert.deepEqual(parseQuery('AppRequests | where Success==false | where TimeGenerated>=ago(15m) | summarize count() by Name'),logs.levels[0].target)
  for(const invalid of ['AppRequests','requests | limit 10','AppRequests | where Success = false','AppRequests | where TimeGenerated >= ago(0m) | summarize count() by Name','AppRequests | where TimeGenerated >= ago(15m) | summarize sum(Missing) by Name']) assert.throws(()=>parseQuery(invalid))
})
test('telemetry targets return independently computed row counts, weighted counts and means',()=>{
  assert.deepEqual(logs.levels.map(l=>Object.fromEntries(runQuery(l.target).values)),[
    {Payment:2,Search:1,Order:1},{checkout:22,catalog:3,profile:4},{Search:190,Order:465,Payment:1200}
  ])
})
