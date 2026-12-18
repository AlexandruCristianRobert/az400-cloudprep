import {test} from 'node:test'
import assert from 'node:assert/strict'
import bank from '../public/data/bank.json' with {type:'json'}
import lessons from '../public/data/lessons.json' with {type:'json'}
import labs from '../study/labs.json' with {type:'json'}
import {findTopics,findWorkshops} from '../src/study/search.mjs'
import {routes,remedy} from '../src/study/remedies.mjs'
import {workshops} from '../src/study/workshop/catalog.mjs'
import {labUrl} from '../src/study/course.mjs'
bank.lessons=Object.fromEntries(lessons.map(l=>[l.theme,l]))

test('technical queries lead to related lessons and the right experiments',()=>{
  for(const [query,id,workshop] of [
    ['canary','3.5','canary'], ['slot','3.5','slots'], ['dependsOn','3.4','dependencies'],
    ['approvals','3.4','checks'], ['template','3.4','expressions'], ['succeeded()','3.4','conditions'],
    ['rollback','3.5','slots'], ['GitHub Actions','3.3','actions'], ['trigger','3.4','triggers'],
    ['runtime','3.4','expressions'], ['restore','2.2'], ['self hosted','3.3'], ['OIDC','4.2'],
    ['KQL','5.2'], ['What-if','3.7'], ['  BICEP  ','3.9']
  ]){
    assert.ok(findTopics(bank,query).some(t=>t.id===id),query)
    if(workshop) assert.ok(findWorkshops(query).some(w=>w.id===workshop),query)
  }
  assert.equal(findTopics(bank,'').length,19)
  assert.deepEqual(findWorkshops(' '),[])
  assert.deepEqual(findTopics(bank,'xyznomatch'),[])
})

test('practice repairs point to real activities and no question has two overrides',()=>{
  const questionIds=new Set(bank.questions.map(q=>q.id))
  const ids=routes.flatMap(([,keys])=>keys.split(' ').map(key=>'cp-'+key))
  assert.ok(ids.length>=100)
  assert.equal(new Set(ids).size,ids.length)
  for(const id of ids) assert.ok(questionIds.has(id),id)
  const urls=new Set([...Object.values(labs).flat().map(labUrl),...workshops.map(w=>'#/study/workshop/'+w.id)])
  for(const q of bank.questions){
    const target=remedy(q)
    assert.ok(target.title)
    if(ids.includes(q.id)) assert.ok(urls.has(target.href),q.id)
    else assert.equal(target.href,'#/study/'+q.th)
  }
  assert.equal(remedy({id:'cp-output-job'}).href,'#/labs/yaml-pipelines/5')
  assert.equal(remedy({id:'cp-branch-only'}).href,'#/study/workshop/conditions')
  assert.equal(remedy({id:'cp-stage-result'}).href,'#/labs/yaml-pipelines/5')
  assert.equal(remedy({id:'cp-environment-review'}).href,'#/labs/deployment-implementation/2')
  assert.equal(remedy({id:'cp-increment-scope'}).href,'#/labs/deployment-strategies/10')
})
