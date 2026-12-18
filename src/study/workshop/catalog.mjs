// Simulated YAML excerpts. Each choice supplies both its displayed lines and
// the corresponding inputs to a small model. No user text or YAML executes.
const pipelines = 'https://learn.microsoft.com/en-us/azure/devops/pipelines/'
const azure = (path) => pipelines + path + (/^(tasks|yaml-schema)\//.test(path)?'?view=azure-pipelines':'?view=azure-devops')
const result = (actual, why, trace, effect) => ({actual, why, trace, effect})
const table = (title,headings,rows,conclusion) => ({kind:'table',title,headings,rows,conclusion})
const answer = (text, why, correct = false) => ({text, why, correct})
const pushes = (branch, folder) => ({
  branch, folder,
  yaml: '  branches:\n    include: [' + (branch || "'*'") + ']\n  paths:\n    include: [' + folder + '/**]'
})

const triggers = {
  id:'triggers', theme:'3.4', title:'Filter pushes without losing PR checks', minutes:8,
  question:'Does the current filter queue a build or leave the pipeline idle?',
  example:{
    yaml:'trigger:\n  branches:\n    include: [dev]\n  paths:\n    include: [web/**]',
    why:'Read each indented block under its parent. A push to dev changing web/index.html matches both lists. A push of the same file to main misses the branch list. A dev push changing only docs/help.md misses the path list.'
  },
  description:'Separate Azure Repos push filters from the policy that validates pull requests.',
  task:'Build only pushes that change api/ on main. Keep every pull request into main covered, even a documentation change.',
  context:'Azure Repos Git has automatic build validation on main for all paths. These are existing branches and active PRs. The YAML is identical on each branch.',
  before:'trigger:', after:'steps:\n- bash: ./test.sh',
  edits:[pushes('main','Api'), pushes(null,'api'), pushes('main','api'), pushes('main','docs')],
  events:[
    {label:'Push main · api/app.cs',branch:'main',folder:'api',expected:'Build'},
    {label:'Push main · docs/faq.md',branch:'main',folder:'docs',expected:'Idle'},
    {label:'Push dev · api/app.cs',branch:'dev',folder:'api',expected:'Idle'},
    {label:'PR into main · docs/faq.md',pr:true,expected:'Build'}
  ],
  outcomes:['Build','Idle'],
  run(e,p) {
    if(e.pr) return result('Build','The target branch policy queues this validation independently of the push filters.',
      table('PR validation',['Target','Rule'],[['main','Automatic build'],['Path scope','All files']],'Branch policy → Build'))
    const branch=!p.branch||p.branch===e.branch
    const path=p.folder===e.folder
    const outcome=branch&&path?'Build':'Idle'
    const filters=table('Push filters',['Input','Include','Match'],[
      [e.branch,p.branch||'*',branch?'Yes':'No'],
      [e.folder+'/',p.folder+'/**',path?'Yes':'No']
    ],String(branch)+' and '+path+' → '+outcome)
    const why=!branch?'The '+e.branch+' branch falls outside the include list.':!path?
      'The path starts with '+e.folder+'/. Git paths are case-sensitive, so it misses '+p.folder+'/**.':
      'Both filters match. '+(p.branch?'The branch is '+e.branch+'.':'The wildcard admits every branch.')+' The file is inside '+p.folder+'/.'
    return result(outcome,why,filters)
  },
  hint:'Read the path one letter at a time. Both the branch and file must match for push CI.',
  transfer:'The team sets trigger to none. A new PR targets main. What queues validation?',
  answers:[
    answer('A YAML pr section','Azure Repos Git uses the target branch policy for this. A YAML PR trigger is supported with other repository providers such as GitHub.'),
    answer('The existing build validation policy','The change disables push CI. The automatic policy on main still queues the PR build.',true),
    answer('Nothing until the merge','Disabling CI has no effect on the existing automatic build validation policy.')
  ],
  sources:[['Azure Repos triggers',azure('repos/azure-repos-git')+'#pr-triggers'],['Path filters',azure('repos/azure-repos-git')+'#paths']]
}

const stages = (...needs) => ({needs,yaml:'  dependsOn: ['+needs.join(', ')+']'})
const dependencies = {
  id:'dependencies', theme:'3.4', title:'Wait for both test stages', minutes:8,
  question:'How many minutes after the pipeline starts does Release begin with this YAML?',
  example:{
    yaml:'- stage: Pack\n  dependsOn: [Build, Lint]',
    why:'The dash starts a stage. The indented key belongs to Pack. The brackets name two prerequisites. If Build and Lint start together and finish at minutes 5 and 3, Pack can start at minute 5. A failed Lint blocks Pack even though Build takes longer.'
  },
  description:'Join two parallel Azure Pipelines stages and see exactly when Release can start.',
  task:'Run Unit and Contract together. Start Release only when both pass. Keep the two checks independent.',
  context:'There are three free agents and enough parallel jobs in one pool. Unit takes 2 minutes and Contract takes 6. The YAML excerpt omits the jobs inside each stage.',
  before:'stages:\n- stage: Unit\n- stage: Contract\n  dependsOn: []\n- stage: Release',
  edits:[stages('Unit'),stages('Unit','Contract'),stages(),stages('Contract')],
  events:[
    {label:'Both pass',expected:'At 6 min'},
    {label:'Contract fails',failed:'Contract',expected:'Skip'},
    {label:'Unit fails',failed:'Unit',expected:'Skip'}
  ],
  outcomes:['At 0 min','At 2 min','At 6 min','Skip'],
  run(e,p) {
    const stages=[['Unit',2],['Contract',6]].map(([name,end])=>({
      name,end,required:p.needs.includes(name),failed:e.failed===name
    }))
    const needs=stages.filter(stage=>stage.required)
    const expected=e.failed?null:Math.max(...stages.map(stage=>stage.end))
    const time=needs.some(stage=>stage.failed)?null:Math.max(0,...needs.map(stage=>stage.end))
    const trace={kind:'timeline',stages,expected,time}
    if(time===null) return result('Skip',e.failed+' is required and failed. Release keeps its default success condition.',trace)
    const why=p.needs.length?'Release waits for '+p.needs.join(' and ')+'.':'An empty list lets Release start immediately.'
    return result('At '+time+' min',why+(e.failed?' The failed '+e.failed+' stage has no dependency path to Release.':
      time===6?' Contract takes 6 minutes.':' Contract is still running.'),trace)
  },
  hint:'The empty list starts Contract alongside Unit. A slow stage can hide a missing dependency when everything passes.',
  transfer:'If you delete the dependsOn line from Release, which stage does it wait for by default?',
  answers:[
    answer('Both earlier stages','The implicit dependency points to the preceding stage. Here Contract has no dependency on Unit.'),
    answer('Neither stage','An explicit empty list removes the default dependency. Omitting the line leaves it in place.'),
    answer('Only Contract','Without the explicit list, Release would depend on the preceding stage, Contract. Contract starts independently of Unit. The repaired YAML above names both stages so neither check can be skipped.',true)
  ],
  sources:[['Stage dependencies',azure('process/stages')+'#specify-dependencies'],['Success conditions',azure('process/conditions')]]
}

const branchTest = "eq(variables['Build.SourceBranch'], 'refs/heads/main')"
const conditions = {
  id:'conditions', theme:'3.4', title:'Stop failed builds on main', minutes:8,
  question:'With this condition, does Azure Pipelines start Release or skip it?',
  example:{
    yaml:"condition: and(succeeded(), eq(variables['ring'], 'test'))",
    why:'Read from the inside out. eq compares the ring variable with test. If the ring matches but an earlier required job failed, the two inputs to and are false and true. The result is false, so this job skips.'
  },
  description:'Repair a branch condition that lets a failed verification reach production.',
  task:'Release only from main, and only if Verify passes. A feature push must never reach production.',
  context:'Verify and Release run in the same Azure Pipelines pool. Each input is a separate push. Stage bodies are omitted.',
  before:'stages:\n- stage: Verify\n- stage: Release\n  dependsOn: Verify',
  edits:[
    {yaml:'  condition: '+branchTest,branch:true},
    {yaml:'  condition: succeeded()',success:true},
    {yaml:'  condition: or(succeeded(), '+branchTest+')',either:true},
    {yaml:'  condition: and(succeeded(), '+branchTest+')',branch:true,success:true}
  ],
  events:[
    {label:'main · Verify fails',branch:'main',ok:false,expected:'Skip'},
    {label:'main · Verify passes',branch:'main',ok:true,expected:'Release'},
    {label:'feat/cart · Verify passes',branch:'feat/cart',ok:true,expected:'Skip'},
    {label:'feat/cart · Verify fails',branch:'feat/cart',ok:false,expected:'Skip'}
  ],
  outcomes:['Skip','Release'],
  run(e,p) {
    const main=e.branch==='main'
    const send=p.either?e.ok||main:(!p.branch||main)&&(!p.success||e.ok)
    const inputs=[['succeeded()',e.ok,!!(p.success||p.either)],['On main',main,!!(p.branch||p.either)]]
    const values=inputs.filter(([,,used])=>used).map(([,value])=>value)
    const expression=values.length===1?String(values[0]):(p.either?'or':'and')+'('+values.join(', ')+')'
    const outcome=send?'Release':'Skip'
    const trace=table('Condition evaluation',['Test','Value','In rule'],inputs.map(([name,value,used])=>
      [name,String(value),used?'Yes':'Ignored']),expression+' → '+outcome)
    const why=p.either?'or() accepts either true value.':!p.success?
      'A custom condition replaces the default success check. Only the branch is tested.':!p.branch?
      'succeeded() checks Verify alone. Any branch can pass.':'and() requires both values to be true.'
    return result(outcome,why,trace)
  },
  hint:'dependsOn controls ordering. Check what happens to the implicit success test once you set condition.',
  transfer:'A later step must publish test reports even after the test runner fails. It should skip a canceled run. Which condition fits?',
  answers:[
    answer('succeededOrFailed()','Reports need a different rule from deployment. This covers success and failure while excluding cancellation.',true),
    answer('always()','This can run even after cancellation. That is broader than the reporting requirement.'),
    answer('succeeded()','The failure is exactly when you need the report. This would suppress it.')
  ],
  sources:[['Pipeline conditions',azure('process/conditions')]]
}

const expressions = {
  id:'expressions', theme:'3.4', title:'Read the tag at the right time', minutes:8,
  question:'Which value appears in the log of the second Bash step?',
  example:{
    yaml:'variables:\n  color: blue\nsteps:\n- bash: echo "##vso[task.setvariable variable=color]red"\n- bash: echo "${{ variables.color }} $(color)"',
    why:'The last step prints blue red. The template expression was replaced with blue while the plan was built. The macro read red just before the task ran. A third syntax, $[ … ], computes a runtime expression such as a variable from another job’s output.'
  },
  description:'Trace a variable from template expansion through two tasks in the same job.',
  task:'Print the version written by the first step. The initial value is a placeholder, and the branch name is unrelated to the version.',
  context:'The first Bash step emits an Azure Pipelines logging command. The agent stores the new value of tag for subsequent steps in this job.',
  before:'variables:\n  tag: draft\nsteps:\n- bash: |\n    echo "##vso[task.setvariable variable=tag]v$(Build.BuildId)"',
  edits:[
    {yaml:'- bash: echo "${{ variables.tag }}"',read:'plan'},
    {yaml:'- bash: echo "$(tag)"',read:'task'},
    {yaml:'- bash: echo "$(Build.SourceBranchName)"',read:'branch'},
    {yaml:'- bash: echo "$(Build.BuildId)"',read:'id'}
  ],
  events:[
    {label:'Build 42 · main',id:'42',branch:'main',expected:'v42'},
    {label:'Build 91 · patch',id:'91',branch:'patch',expected:'v91'},
    {label:'Build 105 · main',id:'105',branch:'main',expected:'v105'}
  ],
  outcomes:['42','main','draft','v42'],
  run(e,p) {
    const tag='v'+e.id
    const [value,read,why]={
      plan:['draft','Template','Template expansion captured draft before the job started. Setting tag to '+tag+' cannot rewrite that expanded text.'],
      branch:[e.branch,'Branch name','The macro reads the branch name. The first step updates tag, a different variable.'],
      id:[e.id,'Build ID','The build ID supplies just the number. The first step added v when it set tag.'],
      task:[tag,'Tag macro','The agent expands $(tag) before the second task, after the logging command sets it to '+tag+'.']
    }[p.read]
    const trace=table('When the value is chosen',['Phase','tag','Print value'],[
      ['Plan','draft',p.read==='plan'?value:'Pending'],
      ['Step 1',tag,p.read==='plan'?value:'Pending'],
      ['Step 2',tag,value]
    ],read+' → '+value)
    return result(value,why,trace)
  },
  hint:'Locate the moment each expression becomes text. The macro in a task input expands immediately before that task runs.',
  transfer:'The first step also discovers whether an audit is needed. When should the next step decide whether to run?',
  answers:[
    answer('At template expansion with ${{ if }}','The plan exists before the first task discovers the result. Template expansion cannot consult that later task.'),
    answer('At runtime using a step condition','Keep the step in the plan. Let its condition examine the variable written by the previous task, preserving the required success check.',true),
    answer('When a compile-time parameter is declared','Parameter values are already fixed before the discovery step runs.')
  ],
  sources:[['Variable syntax',azure('process/variables')+'#understand-variable-syntax'],['Set variables in scripts',azure('process/set-variables-scripts')]]
}

const checks = {
  id:'checks', theme:'3.4', title:'Move approval after validation', minutes:10,
  question:'When does operations get an approval request with the current structure?',
  example:{
    yaml:'- stage: Preview\n  jobs:\n  - job: Package\n  - deployment: Publish\n    environment: demo',
    why:'Suppose demo has an approval check. Draw a box around Preview and both jobs. The check guards the whole box. If approval is rejected, even Package cannot start. A separate earlier stage outside the box can finish first.'
  },
  description:'Find out when an environment owner gets asked to approve a release.',
  task:'Finish Verify before asking operations to approve. If tests fail, never ask. A rejection must block the deployment.',
  context:'The owner configured an approval on the prod environment. There are no other checks. These structural excerpts omit each deployment strategy and the steps in Verify.',
  before:'stages:\n- stage: Test\n  jobs:\n  - job: Verify',
  edits:[
    {yaml:'  - deployment: Ship\n    dependsOn: Verify\n    environment: prod',same:true},
    {yaml:'- stage: Deploy\n  dependsOn: []\n  jobs:\n  - deployment: Ship\n    environment: prod',independent:true},
    {yaml:'- stage: Deploy\n  dependsOn: Test\n  jobs:\n  - deployment: Ship\n    environment: prod'}
  ],
  events:[
    {label:'Tests would fail',ok:false,approve:true,expected:'No request',effect:'Ship blocked'},
    {label:'Tests pass · approved',ok:true,approve:true,expected:'Ask after tests',effect:'Ship runs'},
    {label:'Tests pass · rejected',ok:true,approve:false,expected:'Ask after tests',effect:'Ship blocked'}
  ],
  outcomes:['Ask before tests','No request','Ask after tests','Ask in parallel'],
  run(e,p) {
    const effect=e.approve && (p.independent||e.ok)?'Ship runs':'Ship blocked'
    const verify=['Verify',p.same&&!e.approve?'Blocked':e.ok?'Passed':'Failed']
    const approval=['Approval',!p.same&&!p.independent&&!e.ok?'No request':e.approve?'Granted':'Rejected']
    const trace=table('Approval sequence',['Order','Operation','Result'],(p.same?[approval,verify]:[verify,approval])
      .map(([name,value],i)=>[p.independent?'Parallel':String(i+1),name,value]),effect)
    if(p.same) return result('Ask before tests','The approval guards the entire Test stage, including Verify. '+(!e.approve?
      'Rejection blocks the tests too.':e.ok?'Verify starts only after approval.':'The owner approves before the failing tests run.'),trace,effect)
    if(p.independent) return result('Ask in parallel','Deploy can request approval as soon as the pipeline starts. '+(e.approve?
      'Ship can run without waiting for Verify.':'Rejection blocks Ship, but the request still came too early.'),trace,effect)
    if(!e.ok) return result('No request','Test failed. Deploy keeps its default success condition and never reaches the protected environment.',trace,effect)
    return result('Ask after tests','Test succeeded, so the prod check now runs. '+(e.approve?'Approval allows Ship to run.':'Rejection keeps Ship from running.'),trace,effect)
  },
  hint:'A check protects a resource before the consuming stage starts. A dependency between jobs inside that stage cannot postpone the request.',
  transfer:'Operations wants to change the required approvers without giving pipeline authors control of the list. Where should they edit it?',
  answers:[
    answer('The prod environment’s Approvals and checks','The resource owner manages this check outside the pipeline YAML. The deployment job consumes that protected resource.',true),
    answer('A YAML variable beside Ship','An author could edit that variable. It does not change the resource’s approval check.'),
    answer('The branch reviewer policy','A reviewer can gate a merge. This requirement concerns deployment to a specific environment.')
  ],
  sources:[['Approvals and checks',azure('process/approvals')],['Deployment jobs',azure('process/deployment-jobs')]]
}

const github = (...needs) => ({needs,yaml:'    needs: ['+needs.join(', ')+']'})
const actions = {
  id:'actions', theme:'3.4', title:'Port a release to GitHub Actions', minutes:8,
  question:'What happens when GitHub loads the current job definition?',
  example:{
    yaml:'jobs:\n  lint:\n    # …\n  publish:\n    needs: lint',
    why:'These are sibling jobs because their names begin in the same column. The indented needs key belongs to publish and establishes the order. A successful lint unlocks publish. For several job IDs, use a list in brackets.'
  },
  description:'Translate an Azure job dependency into GitHub Actions without dropping a check.',
  task:'Port Azure Pipelines dependsOn: [build, scan] to GitHub Actions. Keep build and scan parallel. Release only if both succeed.',
  context:'Each job has a runner and steps, omitted here. Build and scan have no dependencies. The release job uses the default success rule.',
  file:'.github/workflows/release.yml',
  before:'on: push\njobs:\n  build:\n    # …\n  scan:\n    # …\n  release:',
  edits:[{yaml:'    dependsOn: [build, scan]',invalid:true},github('build'),github('scan'),github('build','scan')],
  events:[
    {label:'Both would pass',expected:'Release'},
    {label:'Scan would fail',failed:'scan',expected:'Skip'},
    {label:'Build would fail',failed:'build',expected:'Skip'}
  ],
  outcomes:['Release','Invalid key','Skip'],
  run(e,p) {
    if(p.invalid) return result('Invalid key','GitHub Actions cannot load a job with the Azure Pipelines key dependsOn. The workflow fails validation before any runner starts.',
      table('Workflow validation',['Phase','State'],[['Read YAML','Invalid job key'],['Start runners','Blocked']],'No jobs run'))
    const outcome=p.needs.includes(e.failed)?'Skip':'Release'
    const trace=table('Parallel jobs',['Job','Result','In needs'],['build','scan'].map(name=>
      [name,e.failed===name?'Failed':'Passed',p.needs.includes(name)?'Yes':'No']),p.needs.join(' + ')+' → '+outcome)
    if(outcome==='Skip') return result(outcome,'The required job '+e.failed+' failed, so GitHub skips release.',trace)
    return result(outcome,'The listed jobs succeeded. '+(e.failed?'The failed job '+e.failed+' is missing from needs.':'Release waits for '+p.needs.join(' and ')+'.'),trace)
  },
  hint:'Find the GitHub job key that declares prerequisites. Check each failure input separately.',
  transfer:'A new docs job is independent of build and scan. It fails while both required jobs pass. What happens to release?',
  answers:[
    answer('It waits for a successful docs rerun','A sibling job is not an implicit dependency. Release only waits for its dependency chain.'),
    answer('It is skipped because the workflow has a failure','A failed independent sibling does not block the release job, even if the workflow as a whole ends in failure.'),
    answer('It runs after build and scan pass','Docs is outside the release dependency chain. Add it to needs if it should also gate release.',true)
  ],
  sources:[['GitHub job dependencies','https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds'],['Azure job dependencies',azure('process/phases')+'#dependencies']]
}

const canary = {
  id:'canary', theme:'3.5', title:'Catch a failing canary', minutes:10,
  question:'With this Bash comparison, does the rollout advance or stop?',
  example:{
    yaml:'- bash: |\n    (( 100 * ERRORS < 200 ))',
    why:'The vertical bar starts the script block. With 200 candidate requests and one failure, 100 × 1 is below 200. The test passes at 0.5%. Two failures make the sides equal. The strict comparison fails at exactly 1%.'
  },
  description:'Use the right request count and boundary before increasing traffic to a new version.',
  task:'Advance only when fewer than 1% of candidate requests failed. At exactly 1%, stop. Existing traffic must never hide candidate errors.',
  context:'Each window sends 500 requests to the candidate and 9,500 to stable. The agent supplies ERRORS for the candidate and TOTAL_ERRORS for both. In Bash, ((…)) exits successfully when the comparison is true. The next step needs success.',
  before:'steps:\n- bash: |',
  after:'- bash: ./increase-traffic.sh',
  edits:[
    {yaml:'    (( 100 * TOTAL_ERRORS < 10000 ))',all:true},
    {yaml:'    (( 100 * ERRORS < 500 ))'},
    {yaml:'    (( 100 * ERRORS <= 500 ))',inclusive:true},
    {yaml:'    (( 100 * ERRORS < 10000 ))',wrongBase:true}
  ],
  events:[
    {label:'20 candidate errors · 10 stable',errors:20,stable:10,expected:'Stop'},
    {label:'5 candidate errors · 0 stable',errors:5,stable:0,expected:'Stop'},
    {label:'4 candidate errors · 6 stable',errors:4,stable:6,expected:'Advance'},
    {label:'99 candidate errors · 2 stable',errors:99,stable:2,expected:'Stop'}
  ],
  outcomes:['Stop','Advance'],
  run(e,p) {
    const bad=e.errors+(p.all?e.stable:0)
    const base=p.all||p.wrongBase?10000:500
    const pass=p.inclusive?100*bad<=base:100*bad<base
    const trace={kind:'rates',inclusive:!!p.inclusive,measured:100*bad/base,candidate:100*e.errors/500}
    const reason=p.all?'The combined rate can hide the candidate’s failures.':p.wrongBase?
      'Candidate errors are divided by all requests. Only 500 reached the candidate.':p.inclusive?
      'The inclusive comparison allows exactly 1%.':'Only a candidate rate below 1% advances.'
    return result(pass?'Advance':'Stop',bad+' / '+base+' = '+trace.measured+'%. '+reason,trace)
  },
  hint:'The numerator and denominator must describe the same population. Multiply errors by 100 to avoid integer division. Check the boundary of five errors.',
  transfer:'At the next traffic level the candidate gets 2,000 requests and 18 fail. The observation window is complete and no other checks apply. What should the updated gate do?',
  answers:[
    answer('Stop because 18 exceeds five','Five was the boundary for 500 requests. The comparison must use the current sample size.'),
    answer('Advance because the candidate rate is 0.9%','18 divided by 2,000 is 0.009. In a real rollout, supply the observed request count instead of hard-coding 500.',true),
    answer('Wait for zero candidate errors','The agreed policy allows a nonzero failure rate below 1%.')
  ],
  sources:[['Progressive exposure','https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments'],['Azure Bash steps',azure('yaml-schema/steps-bash')]]
}

const setting = (sticky,fixed) => ({
  sticky,fixed,
  yaml:'      [{"name":"ApiTarget",\n        "value":"'+(fixed||'$(StagingApi)')+'",\n        "slotSetting":'+sticky+'}]'
})
const slots = {
  id:'slots', theme:'3.6', title:'Keep production settings in place', minutes:10,
  question:'Which value will the production slot use for ApiTarget after the swap?',
  input:'Before swap\nProduction = live\nStaging = test',
  example:{
    yaml:'appSettings: |\n  [{"name":"Banner",\n    "value":"Preview",\n    "slotSetting":true}]',
    why:'The YAML block contains a JSON array with one app setting. If staging shows Preview and production shows Welcome, a slot-specific Banner leaves Welcome in production after the content swaps. With a swappable Banner, Preview moves into production.'
  },
  description:'Predict which App Service setting follows the code through a slot swap.',
  task:'Stage a new checkout build against its own test API. After a successful swap, the production slot must still use live and staging must keep its own API.',
  context:'Production starts with ApiTarget set to live. This task updates staging before a separate swap. Each run starts fresh. StagingApi supplies test or qa. The slot setting flag controls whether this setting name stays with its slot.',
  before:'- task: AzureAppServiceSettings@1\n  inputs:\n    azureSubscription: Demo\n    appName: checkout\n    resourceGroupName: rg-demo\n    slotName: staging\n    appSettings: |',
  edits:[setting(false),setting(true,'live'),setting(true),setting(true,'test')],
  events:[
    {label:'Production after swap · StagingApi=test',target:'test',production:true,swap:true,expected:'live'},
    {label:'Staging before swap · StagingApi=test',target:'test',expected:'test'},
    {label:'Staging after swap · StagingApi=qa',target:'qa',swap:true,expected:'qa'},
    {label:'Production after swap · StagingApi=qa',target:'qa',production:true,swap:true,expected:'live'}
  ],
  outcomes:['test','live','qa'],
  run(e,p) {
    const staging=p.fixed||e.target
    const swapped=e.swap&&!p.sticky
    const productionNow=swapped?staging:'live'
    const stagingNow=swapped?'live':staging
    const actual=e.production?productionNow:stagingNow
    const trace=e.swap?table('ApiTarget by slot',['Slot','Before','After swap'],[
      ['Production','live',productionNow],['Staging',staging,stagingNow]
    ],p.sticky?'Code moves, values stay':'Code and values move together'):
      table('ApiTarget by slot',['Slot','After task'],[['Production',productionNow],['Staging',stagingNow]],'Swap pending')
    const why=p.fixed==='live'?'The task overwrites the staging target with live. This exposes staging to production before the swap.':
      p.fixed==='test'?'The setting stays with the slot, but the literal test ignores StagingApi. A QA run still uses test.':
      !e.swap?'The macro supplies '+staging+' as the staging value before the swap.':p.sticky?
      'The setting stays with each slot as the code moves. Production keeps live and staging keeps '+staging+'.':
      'The setting moves with the app content. Production receives '+staging+' and staging receives live.'
    return result(actual,why,trace)
  },
  hint:'Keep the staging value configurable. Then decide whether this name should travel with the build or stay with the slot.',
  transfer:'The new build causes errors. You swap the same slots back with the corrected setting. Which result should you expect?',
  answers:[
    answer('The old build serves production using live','The old app content returns. Each slot keeps its own API setting. A slot swap does not reverse database changes.',true),
    answer('The old build serves production using the test API','The corrected flag keeps ApiTarget attached to its slot through both swaps.'),
    answer('The swap also rolls back the database schema','App Service exchanges app content and swappable configuration. External database state requires a separate recovery plan.')
  ],
  sources:[['App Service slot swaps','https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots#which-settings-are-swapped'],['App Service settings task',azure('tasks/reference/azure-app-service-settings-v1')]]
}

export const workshops = [triggers,dependencies,conditions,expressions,checks,actions,canary,slots]
