import {test} from 'node:test'
import assert from 'node:assert/strict'
import incidents from '../study/fieldwork/index.mjs'
import {changeIncident,progressOf,firstScore} from '../src/study/incident.mjs'

test('all incidents support mistakes, hints and resume without credit for assisted first responses',()=>{
  for(const entry of Object.values(incidents)) {
    let saved={}
    function act(action,choice) {
      const previous=JSON.stringify(saved)
      const next=changeIncident(entry,saved,action,choice)
      assert.equal(JSON.stringify(saved),previous)
      saved=JSON.parse(JSON.stringify(next))
      return progressOf(entry,saved)
    }
    for(const [i,step] of entry.steps.entries()){
      assert.equal(act('advance').index,i)
      assert.equal(act('submit',-1).last,null)
      if(!i) assert.equal(act('submit',(step.correct+1)%step.choices.length).correct,false)
      if(i===1) act('hint')
      assert.equal(act('submit',step.correct).correct,true)
      assert.equal(act('advance').done,i===2)
    }
    assert.equal(firstScore(entry,saved),1)
    assert.equal(act('replay').solved,true)
    assert.equal(progressOf(entry,saved).index,0)
    assert.equal(firstScore(entry,saved),0)
  }
})
