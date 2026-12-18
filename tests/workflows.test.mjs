import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatch,inspectBoard,releaseBranch,inspectBranch,permissions,roles,scopes,resources,inspectAccess,blobAccess} from '../src/practice/workflows.mjs'
import {simulations} from '../src/practice/simulations.mjs'
import bank from '../practice/index.mjs'

test('interactive collection covers all five domains and links to real lessons and references',()=>{
  assert.deepEqual([...new Set(simulations.map(s=>s.theme[0]))].sort(),['1','2','3','4','5'])
  for(const s of simulations) {
    assert.ok(bank.references[s.reference])
    assert.ok(bank.themes.some(t=>t.id===s.theme))
  }
})

test('all successful dispatch paths respect the move budget, dependency, capacity and value constraints',()=>{
  for(const level of dispatch.levels) {
    let count=0
    function explore(moves) {
      const result=inspectBoard(level,moves)
      if(result.error) return
      for(const lane of [1,2]) assert.ok(result.cards.filter(c=>c.lane===lane).length<=level.capacity[lane])
      for(const c of result.cards) {
        if(c.needs&&c.lane>0) assert.equal(result.cards.find(d=>d.id===c.needs).lane,3)
        if(c.blocked) assert.equal(c.lane,2)
      }
      if(result.solved) {
        assert.equal(moves.length,level.limit)
        count++
      } else if(moves.length<level.limit) {
        for(const c of result.cards) explore([...moves,c.id])
      }
    }
    explore([])
    assert.ok(count>0,level.name)
  }
  assert.match(inspectBoard(dispatch.levels[0],[21]).error,/Review/)
  assert.match(inspectBoard(dispatch.levels[1],[36]).error,/#34/)
  assert.match(inspectBoard(dispatch.levels[2],[45,51,51,54,54,54,49]).error,/moves/)
})

test('only release-safe command sequences solve the corresponding backport exercises',()=>{
  const desired=[['git cherry-pick 84bcd22'],['git revert 40cbb15'],['git cherry-pick aba0283','git cherry-pick e913fa0']]
  for(const [index,level] of releaseBranch.levels.entries()) {
    const commands=['git merge main',...level.main.map(c=>'git cherry-pick '+c.id),...level.release.map(c=>'git revert '+c.id)]
    const paths=level.limit===1?commands.map(cmd=>[cmd]):commands.flatMap(a=>commands.map(b=>[a,b]))
    assert.deepEqual(paths.filter(path=>inspectBranch(level,path).solved),[desired[index]])
    const final=inspectBranch(level,desired[index])
    assert.deepEqual(final.history.slice(0,level.release.length),level.release)
    assert.equal(final.history.length,level.release.length+level.limit)
    assert.deepEqual(final.patches.map(p=>p.id),level.target)
    assert.ok(inspectBranch(level,['unrecognized command']).error)
    assert.ok(inspectBranch(level,['git merge main | extra']).error)
    assert.ok(inspectBranch(level,['git revert x']).error)
  }
  assert.ok(inspectBranch(releaseBranch.levels[2],['git cherry-pick e913fa0']).error)
})

test('role validation checks inheritance and limits, including access for future resources',()=>{
  const assignments=roles.flatMap(({id:role})=>scopes.map(({id:scope})=>({role,scope})))
  const pairs=assignments.flatMap((a,i)=>assignments.slice(i+1).map(b=>[a,b]))
  const options=[[],...assignments.map(a=>[a]),...pairs]
  for(const level of permissions.levels) {
    assert.ok(inspectAccess(level,level.start))
    const valid=options.filter(grants=>!inspectAccess(level,grants))
    assert.equal(valid.length,1)
    assert.deepEqual(valid[0],level.required)
  }
  assert.equal(blobAccess([{scope:'all',role:'reader'}],'reports'),0)
  assert.equal(blobAccess([{scope:'live',role:'manage'},{scope:'labels',role:'data'}],'labels'),2)
  assert.equal(blobAccess([{scope:'live',role:'manage'}],'sandbox'),0)
  assert.match(inspectAccess(permissions.levels[1],['reports','labels'].map(scope=>({scope,role:'manage'}))),/inherit/)
  assert.deepEqual(resources.map(r=>blobAccess(permissions.levels[2].required,r.id)),[1,2,1,0])
})
