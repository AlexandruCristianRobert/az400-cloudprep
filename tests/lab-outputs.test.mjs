import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {studyLab} from '../scripts/lab-links.mjs'

const html=readFileSync('public/labs/yaml-pipelines.html','utf8')
function loadLab(source){
  const script=source.match(/<script>([\s\S]+?)<\/script>/)[1]
  return runInNewContext(script+'\n;({grade,modelAnswer,exercises:MODULES[4].exercises,all:MODULES.flatMap(m=>m.exercises)})',
    {},{timeout:2000,contextCodeGeneration:{strings:false,wasm:false}})
}
const {grade,modelAnswer,exercises,all}=loadLab(html)
const [producer,crossStage]=exercises
const answer=modelAnswer(producer)
const check=text=>grade(producer,text).ok
const output="dependencies.Detect.outputs['check.changed']"
const comparison="eq("+output+", 'true')"
const condition=value=>answer.replace(/condition: .*/,()=> 'condition: '+value)

test('output variables require the emitted true value on the named Detect step',()=>{
  assert.equal(check(answer),true)
  for(const tail of ['false','','trueish','true extra'])
    assert.equal(check(answer.replace(']true"',']'+tail+'"')),false,tail)
  assert.equal(check(answer.replace('bash: echo','displayName: echo')),false)
  assert.equal(check(answer.replace('bash: echo','bash: |\n          # echo')),false)
  assert.equal(check(answer.replace('bash: echo','bash: |\n          echo')),true)
  assert.equal(check(answer.replace('bash: echo','pwsh: Write-Host')),true)
  assert.equal(check(answer.replace('bash: echo','bash: Write-Host')),false)
  assert.equal(check(answer.replace('variable=changed;isOutput=true','isOutput=true;variable=changed;')),true)
  const wrongJob=answer.replace('- bash: echo','- bash: echo skip\n        name: check\n  - job: Other\n    steps:\n      - bash: echo')
  assert.equal(check(wrongJob),false)
})

test('the Build guard tests the output, in either order, with an optional success requirement',()=>{
  for(const eq of [comparison,"eq( 'true' , "+output+" )"]){
    for(const good of [eq,'and(succeeded(), '+eq+')','and('+eq+', succeeded())','>-\n      and(succeeded(),\n          '+eq+')'])
      assert.equal(check(condition(good)),true,good)
    for(const bad of ['or(true, '+eq+')','not('+eq+')','and(not(succeeded()), '+eq+')',
      'and('+eq+', false)',eq+')',eq.replace('check.changed','check. changed'),eq+'\n    condition: always()'])
      assert.equal(check(condition(bad)),false,bad)
  }
})

test('the runtime mapping and the script consuming it must belong to Build',()=>{
  const list=answer.replace('srcChanged: $[','- name: srcChanged\n        value: $[')
  assert.equal(check(list),true)
  const wrongJob=list.replace('    variables:','    steps:\n      - script: echo $(srcChanged)\n  - job: Other\n    variables:')
  assert.equal(check(wrongJob),false)
  assert.equal(check(answer.replace('srcChanged: $[','srcChanged: wrong $[')),false)
  assert.equal(check(answer.replace('- script: echo','- displayName: echo')),false)
  assert.equal(check(answer.replace('- script: echo','- script: echo skipped # echo')),false)
})

test('both documented stage guard spellings work while the job mapping needs stageDependencies',()=>{
  assert.deepEqual(Array.from(exercises,ex=>ex.id),['ov1','ov2','ov3','ov4'])
  assert.match(crossStage.why,/stageDependencies\.Build\.Version/)
  assert.match(exercises[3].why,/deploy_10/)
  const blanks=modelAnswer(crossStage)
  blanks[2]='stageDependencies'
  assert.equal(grade(crossStage,blanks).ok,true)
  blanks[4]='dependencies'
  assert.equal(grade(crossStage,blanks).ok,false)
})

for(const [id,stage] of [['eo1','Deploy'],['en1','Production'],['mx1','DeployProd']]){
  test(id+' requires success and main together on '+stage,()=>{
    const ex=all.find(e=>e.id===id)
    const original=modelAnswer(ex)
    const branch="eq(variables['Build.SourceBranch'], 'refs/heads/main')"
    const guard='and(succeeded(), '+branch+')'
    assert.ok(original.includes(guard))
    assert.match(ex.q,/For the stage condition/)
    const passes=rule=>grade(ex,original.replace(guard,()=>rule)).ok
    for(const eq of [branch, "eq( 'refs/heads/main' , variables [ 'Build.SourceBranch' ] )"]){
      for(const rule of ['and(succeeded(), '+eq+')', 'AND( '+eq+' , succeeded() )',
        '>-\n      and(succeeded(),\n          '+eq+')']){
        assert.equal(passes(rule),true,rule)
      }
    }
    for(const rule of ['succeeded()',branch,'or(succeeded(), '+branch+')',
      'and(not(succeeded()), '+branch+')','and(succeeded(), not('+branch+'))',
      'and(succeeded(), or(true, '+branch+'))','and(succeeded(), '+branch+', false)',
      guard.slice(0,-1),guard.replace('/main','/ma in'),guard.replace('Build.SourceBranch','Build.SourceBranchName'),
      guard+'\n    condition: always()',guard+'\n  - stage: '+stage+'\n    condition: always()']){
      assert.equal(passes(rule),false,rule)
    }
  })
}

test('import restores stage and output checks and all YAML trainer model answers still pass',()=>{
  const legacy=html.replace(/(\{id:"ov1",[\s\S]*?\n     checks:)[\s\S]*?(,\n     hint:)/,'$1[]$2')
    .replace(/function comparisonGuard\([\s\S]*?(?=\/\/ "trigger includes branch b")/,'')
    .replace(/        <li>For the stage condition,.*\n/g,'')
    .replace(/mainStage\(a,"(Production|DeployProd)"\)/g,'a.item("stages", {stage:"$1", condition:v => hasSucc(v) && isMainCond(v)})')
    .replace('    src, entries,\n    h: (p, w) => find','    src,\n    h: (p, w) => find')
    .replace('if (l.match(/^ */)[0].length > col)','if (l.match(/^ */)[0].length > lineCol)')
  assert.notEqual(legacy,html)
  assert.equal(studyLab(legacy,'yaml-pipelines'),html)
  assert.equal(studyLab(html,'yaml-pipelines'),html)
  for(const ex of all) assert.equal(grade(ex,modelAnswer(ex)).ok,true,ex.id)
})
