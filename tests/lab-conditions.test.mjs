import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {studyLab} from '../scripts/lab-links.mjs'

const html=readFileSync('public/labs/azure-pipelines.html','utf8')
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1]
const {check,solution}=runInNewContext(script+'\n;({check:source=>runChecks(8,source).every(r=>r.ok),solution:LESSONS[8].exercise.solution})',
  {},{timeout:2000,contextCodeGeneration:{strings:false,wasm:false}})
const branch="eq(variables['Build.SourceBranch'], 'refs/heads/main')"
const reason="ne(variables['Build.Reason'], 'PullRequest')"
const deploy='and(succeeded(), '+branch+')'
const integrate='and(succeeded(), '+reason+')'

test('the first-day lab checks both operands on one step, with either operand order',()=>{
  assert.equal(check(solution),true)
  assert.equal(check(solution.replace(deploy,'and( '+branch+' , succeeded() )')),true)
  assert.equal(check(solution.replace(integrate,'and('+reason+', succeeded())')),true)
  for(const [guard,comparison] of [[deploy,branch],[integrate,reason]]) {
    for(const broken of ['or(succeeded(), '+comparison+')', 'and(not(succeeded()), '+comparison+')',
      'and(succeeded(), not('+comparison+'))','and(succeeded(), '+comparison+', false)',guard.slice(0,-1),
      guard.replace(/\['([^']+)'\]/,'.$1'),guard.replace('and(','and(false, or(')+')']){
      assert.equal(check(solution.replace(guard,broken)),false,broken)
    }
  }
  assert.equal(check(solution.replace(deploy,"and(succeeded(), true)\n  - script: echo duplicate\n    displayName: Deploy\n    condition: "+branch)),false)
  assert.equal(studyLab(html,'azure-pipelines'),html)
})
