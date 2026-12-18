import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compile,explain,evaluate} from '../src/study/conditions/expression.mjs'
import {missions,checkMission} from '../src/study/conditions/missions.mjs'

const run={branch:'refs/heads/main',reason:'IndividualCI',status:'Succeeded',canceled:false}
const branch="eq(variables['Build.SourceBranch'], 'refs/heads/main')"
const value=(source,data=run)=>evaluate(compile(source),data)
test('a condition replaces the status check and cancellation matters even after a successful job',()=>{
  const failed={...run,status:'Failed'}
  assert.equal(value(branch,failed),true)
  assert.equal(value('and(succeeded(), '+branch+')',failed),false)
  for(const status of ['Succeeded','SucceededWithIssues','Failed','Canceled']){
    const data={...run,status,canceled:status==='Canceled'}
    assert.equal(value('succeeded()',data),status.startsWith('Succeeded'))
    assert.equal(value('failed()',data),status==='Failed')
    assert.equal(value('succeededOrFailed()',data),status!=='Canceled')
    assert.equal(value('always()',data),true)
    assert.equal(value('not(canceled())',data),status!=='Canceled')
    assert.equal(value("eq(dependencies.Verify.result, 'Succeeded')",data),status==='Succeeded')
  }
  assert.equal(value('succeeded()', {...run,canceled:true}),false)
  assert.equal(value('succeededOrFailed()', {...run,canceled:true}),false)
})

test('recognizes the Azure expression subset and keeps a trace of short-circuited clauses',()=>{
  assert.equal(value("condition: >-\n  And( SUCCEEDED(),\n  startsWith( variables [ 'Build.SourceBranch' ], 'refs/heads/M' ))"),true)
  assert.equal(value("in(variables['Build.Reason'],'BatchedCI','IndividualCI')"),true)
  assert.equal(value("ne('A''B','a''b')"),false)
  assert.equal(value("and(notIn('PR','CI','Push'),contains('release','LEA'),endsWith('v1','1'))"),true)
  assert.equal(value("eq(true, succeeded())"),true)
  const trace=explain(compile("and(failed(), "+branch+")"),run)
  assert.equal(trace.value,false)
  assert.equal(trace.steps.some(s=>s.skipped&&s.text===branch),true)
})
test('unrecognized names, incomplete expressions and unsafe input lead to local diagnostics',()=>{
  for(const text of ['', '()', 'and()', 'succeeded', 'succeeded(1)', 'eq(true)', "'not a boolean'",
    "eq(variables['Build.branch'],'main')",'eq(1,1)', "eq(true,'true')", 'eval(1)', 'constructor()',
    'true || alert(1)', 'always();', 'not('.repeat(32)+'true'+')'.repeat(32), 'a'.repeat(901),
    'eq(variables["Build.SourceBranch"], "main")', 'condition: $[succeeded()]', "eq('a','b'", 'and(true false)']) {
    assert.throws(()=>compile(text),error=>error instanceof SyntaxError&&Number.isInteger(error.column),text)
  }
})
test('each mission has runnable broken code, a working approach and alternatives',()=>{
  for(const m of missions) {
    const result=checkMission(m,m.solution)
    assert.ok(result.passed,m.id)
    assert.ok(result.rows.length>=12)
    assert.ok(result.rows.every(r=>r.match&&r.why))
    assert.ok(!checkMission(m,m.starter).passed)
    assert.ok(!checkMission(m,'true').passed)
    assert.ok(!checkMission(m,'false').passed)
  }
  const [prod,report,release,strict]=missions
  assert.ok(checkMission(prod,'and('+branch+', succeeded())').passed)
  assert.ok(checkMission(report,'not(canceled())').passed)
  assert.ok(!checkMission(release,'and(succeeded(), or('+branch+",startsWith(variables['Build.SourceBranch'],'refs/heads/release')))").passed)
  assert.ok(!checkMission(strict,strict.solution.replace("eq(dependencies.Verify.result, 'Succeeded')","succeeded()")).passed)
})

test('a condition must survive similar branch names, a new trigger and cancellation after a failed job',()=>{
  const [,report,release,strict]=missions
  for(const [m,source] of [
    [strict,strict.solution.replace("eq(variables['Build.SourceBranch']", "startsWith(variables['Build.SourceBranch']")],
    [strict,strict.solution.replace("in(variables['Build.Reason'], 'IndividualCI', 'BatchedCI')","notIn(variables['Build.Reason'], 'Schedule', 'Manual')")],
    [release,release.solution.replace("startsWith(variables['Build.SourceBranch'], 'refs/heads/release/')","contains(variables['Build.SourceBranch'], 'release/')")],
    [report,'or(failed(), succeeded())']
  ]) assert.ok(checkMission(m,source).errors.length>0,source)
})
