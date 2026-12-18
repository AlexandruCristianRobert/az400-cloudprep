// Small deterministic models for a Kanban board, a release branch and Azure role scopes.
// Only the learner's moves are stored. Derive their effects from the scenario on each render.
export const lanes=['Ready','Active','Review','Done']
export const dispatch={
  id:'depot',title:'Unblock the delivery team',focus:'Kanban and work in progress',theme:'1.1',reference:'board',
  levels:[
    {name:'Finish before starting',limit:3,capacity:[null,2,1],required:[18,21],
      goal:'Finish #18 Label printing and #21 Address lookup in three moves. Keep both work-in-progress limits intact.',
      hint:'Free up the last working column first. The review slot is already occupied.',
      cards:[
        {id:25,name:'Tracking link',lane:0},
        {id:21,name:'Address lookup',lane:1},
        {id:22,name:'Refund email',lane:1},
        {id:18,name:'Label printing',lane:2}
      ]},
    {name:'Clear a blocker',limit:7,capacity:[null,1,1],required:[34,36],
      goal:'Finish #34 Tracking API and #36 Return labels in seven moves. A blocked item still occupies a review slot. Resolving the blocker costs one move.',
      hint:'Resolve the stalled review even though it is outside your two targets. Clear the review slot before pulling new work.',
      cards:[
        {id:36,name:'Return labels',lane:0,needs:34},
        {id:39,name:'Brand colors',lane:0},
        {id:34,name:'Tracking API',lane:1},
        {id:32,name:'Rate limits',lane:2,blocked:true}
      ]},
    {name:'Choose by value',limit:6,capacity:[null,2,1],points:15,
      goal:'Deliver at least 15 value points in six moves. Only completed work earns points. Account for the prerequisite on the highest-value item.',
      hint:'The invoice change needs the webhook delivered first. Include the score from the card that already occupies Review.',
      cards:[
        {id:53,name:'Invoice export',lane:0,needs:49,points:9},
        {id:54,name:'Status page',lane:0,points:4},
        {id:49,name:'Shipment webhook',lane:1,points:5},
        {id:51,name:'Email banner',lane:1,points:2},
        {id:45,name:'Address format',lane:2,points:1}
      ]}
  ]
}

export function inspectBoard(level,moves=[]) {
  const cards=level.cards.map(card=>({...card}))
  const done=id=>cards.some(c=>c.id===id&&c.lane===3)
  function reason(card,i) {
    if(!card||card.lane===3) return 'That item is already complete.'
    if(i>=level.limit) return 'No moves left. Undo a move to try a different path.'
    if(card.blocked) return ''
    if(card.needs&&!done(card.needs)) return 'Finish #'+card.needs+' before starting this work.'
    const lane=card.lane+1
    if(level.capacity[lane]&&cards.filter(c=>c.lane===lane).length>=level.capacity[lane]) {
      return lanes[lane]+' is at its work-in-progress limit. Finish a card in that column first.'
    }
    return ''
  }
  for(const [i,id] of moves.entries()) {
    const card=cards.find(c=>c.id===id)
    const error=reason(card,i)
    if(error) return {error}
    if(card.blocked) card.blocked=false
    else card.lane++
  }
  const score=cards.reduce((sum,c)=>sum+(c.lane===3?c.points||0:0),0)
  const solved=level.required?level.required.every(done):score>=level.points
  return {cards,score,solved}
}

export const releaseBranch={
  id:'circuit',title:'Repair the release branch',focus:'Git history and backports',theme:'2.2',reference:'cherry',
  levels:[
    {name:'Backport a fix',limit:1,
      goal:'Bring the tax rounding fix to release without the pricing redesign. Keep the legal footer and add exactly one commit.',
      hint:'Merging main would introduce all its changes. One commit contains the independent patch you need.',
      main:[{id:'14a3ef9',name:'Pricing redesign'},{id:'84bcd22',name:'Fix tax rounding'}],
      release:[{id:'375c8bb',name:'Legal footer'}],
      target:['375c8bb','84bcd22']},
    {name:'Undo a regression',limit:1,
      goal:'Reverse the duplicate notifications change on the shared release branch. Preserve the later audit fix and every existing commit. Add one corrective commit.',
      hint:'Reversing the effect of an earlier commit keeps its history visible. Look for its original ID on release.',
      main:[{id:'c37703b',name:'Dashboard redesign'}],
      release:[{id:'40cbb15',name:'Duplicate notifications'},{id:'2298d11',name:'Fix audit records'}],
      target:['2298d11']},
    {name:'Respect prerequisites',limit:2,
      goal:'Backport the receipt formatter and its tests to release in two commits. Keep each new commit buildable. Leave the unrelated theme change on main.',
      hint:'A test consumes the new formatter. Transfer its prerequisite first and skip the intervening theme change.',
      main:[{id:'aba0283',name:'Receipt formatter'},{id:'c9075aa',name:'New theme'},{id:'e913fa0',name:'Receipt tests',needs:'aba0283'}],
      release:[{id:'981cdf0',name:'Existing invoice patch'}],
      target:['981cdf0','aba0283','e913fa0']}
  ]
}

// One fixed fork with independent patches except where a prerequisite is listed.
// We model panel operations only. No shell, Git repository or external input is executed.
export function inspectBranch(level,commands=[]) {
  const patches=new Map(level.release.map(c=>[c.id,c]))
  const history=[...level.release]
  const error=message=>({error:message})
  if(commands.length>level.limit) return error('Commit budget exhausted. Undo the last step to try a different command.')
  for(const [index,command] of commands.entries()) {
    const parts=command.trim().split(/\s+/)
    const [git,op,ref]=parts
    if(git!=='git'||parts.length!==3||!['cherry-pick','revert','merge'].includes(op)) {
      return error('Use git cherry-pick <id>, git revert <id> or git merge main. Use one command at a time.')
    }
    const id='new-'+(index+1)
    if(op==='merge') {
      if(ref!=='main') return error('The available merge source is main.')
      if(history.some(c=>c.merge)) return error('The main branch has already been merged.')
      for(const patch of level.main) patches.set(patch.id,patch)
      history.push({id,name:'Merge main',merge:true})
    } else if(op==='cherry-pick') {
      const patch=level.main.find(c=>c.id===ref)
      if(!patch) return error('Choose a commit ID from main for the backport.')
      if(patches.has(ref)) return error('That change is already present on release.')
      if(patch.needs&&!patches.has(patch.needs)) return error('The tests need '+patch.needs+' first. This order would leave the release build broken.')
      patches.set(ref,patch)
      history.push({id,name:patch.name,from:ref})
    } else {
      const patch=level.release.find(c=>c.id===ref)
      if(!patch||!patches.has(ref)) return error('For this exercise, revert an original release commit that is still in effect.')
      patches.delete(ref)
      history.push({id,name:'Revert '+patch.name,from:ref})
    }
  }
  const missing=level.target.filter(id=>!patches.has(id))
  const extra=[...patches.values()].filter(c=>!level.target.includes(c.id))
  const solved=!missing.length&&!extra.length&&commands.length===level.limit
  return {history,patches:[...patches.values()],missing,extra,solved}
}

export const roles=[
  {id:'reader',name:'Reader',access:0},
  {id:'data',name:'Storage Blob Data Reader',access:1},
  {id:'manage',name:'Storage Blob Data Contributor',access:2}
]
export const scopes=[
  {id:'all',name:'Subscription · Transit'},
  {id:'live',parent:'all',name:'Resource group · rg-live'},
  {id:'cargo',parent:'live',name:'Storage account · cargo'},
  {id:'reports',parent:'cargo',name:'Container · reports'},
  {id:'labels',parent:'cargo',name:'Container · labels'},
  {id:'ledger',parent:'live',name:'Storage account · ledger'},
  {id:'invoices',parent:'ledger',name:'Container · invoices'},
  {id:'dev',parent:'all',name:'Resource group · rg-dev'},
  {id:'testdata',parent:'dev',name:'Storage account · testdata'},
  {id:'sandbox',parent:'testdata',name:'Container · sandbox'}
]
export const resources=scopes.filter(scope=>scope.name.startsWith('Container'))
export const permissions={
  id:'access',title:'Set the right access',focus:'Azure roles and scope',theme:'4.1',reference:'blob',
  levels:[
    {name:'One container',identity:'report-reader',limit:1,
      goal:'Let the reporting identity read blobs in reports only. It must not write or delete blobs. Use a single role assignment.',
      hint:'A management Reader can see resource properties. Blob content needs a data role. Scope it to the container.',
      start:[],required:[{scope:'reports',role:'data'}]},
    {name:'An inherited grant',identity:'label-service',limit:1,
      goal:'Replace the inherited subscription grant. The identity needs read, write and delete on all current and future containers in cargo only. Use one assignment.',
      hint:'A narrower assignment does not cancel a broader one. Remove the subscription grant and grant data access on the account.',
      start:[{scope:'all',role:'manage'}],required:[{scope:'cargo',role:'manage'}]},
    {name:'Two access levels',identity:'export-worker',limit:2,
      goal:'Read blob contents across all present and future accounts in rg-live. Allow writes and deletes only in labels. Keep rg-dev inaccessible. Use at most two grants.',
      hint:'Grant read at the shared parent and add a more powerful role at the one writable leaf.',
      start:[{scope:'live',role:'manage'}],required:[{scope:'live',role:'data'},{scope:'labels',role:'manage'}]}
  ]
}

// Only effective blob data rights are displayed. Higher rights include the lower ones.
// Checking parent scopes too tests intended inheritance for resources created later.
const ancestors=id=>{
  const scope=scopes.find(s=>s.id===id)
  return [id,...(scope?.parent?ancestors(scope.parent):[])]
}
export function blobAccess(grants,id) {
  const parents=ancestors(id)
  return Math.max(0,...grants.filter(g=>parents.includes(g.scope)).map(g=>roles.find(r=>r.id===g.role)?.access||0))
}

export function inspectAccess(level,grants) {
  const compare=id=>blobAccess(grants,id)-blobAccess(level.required,id)
  const excessive=resources.find(r=>compare(r.id)>0)
  const missing=resources.find(r=>compare(r.id)<0)
  if(excessive) return 'Too much access to '+excessive.id+'. Check inherited grants before adding a narrower role.'
  if(missing) return 'Missing blob permissions on '+missing.id+'. Check the data role and its scope.'
  if(scopes.some(s=>compare(s.id)!==0)) return 'Current containers match. Check what new containers and accounts would inherit.'
  if(grants.length>level.limit) return 'The access is correct, but the assignment budget is exceeded. Remove redundant grants.'
  return ''
}
