import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packageTrace,evaluateAudit} from '../src/study/pipeline.mjs'
import exhibits from '../study/exhibits/index.mjs'
import incidents from '../study/fieldwork/index.mjs'
test('the audit needs both gates, including an explicit output validation',()=>{
  for(const [status,risk,expect] of exhibits['3.4'][3].rows)
    assert.equal(evaluateAudit(status,risk).run,expect==='Run')
  assert.equal(evaluateAudit('Passed','').success,false)
  assert.equal(evaluateAudit('Failed','high').run,false)
  assert.equal(evaluateAudit('Passed','low').run,false)
})
test('all nine package choices produce a matching YAML preview and trace',()=>{
  const keys=['isOutput=true',"dependencies.Sign.outputs['stamp.packageId']", 'test -n "$PACKAGE_ID" || exit 1']
  for(const [index,step] of incidents['3.4'].steps.entries()) {
    assert.equal(packageTrace(step,index,null).exhibit,step.exhibit)
    for(const [i,opt] of step.choices.entries()){
      const {exhibit,trace}=packageTrace(step,index,i)
      assert.notEqual(exhibit.text,step.exhibit.text)
      assert.equal(exhibit.text.includes(keys[index]),i===step.correct)
      if(index) assert.ok(exhibit.text.includes(opt.text))
      assert.equal(trace.length,3)
      assert.equal(['pkg-84','Exit 1 · stopped'].includes(trace.at(-1)),step.correct===i)
    }
  }
})
