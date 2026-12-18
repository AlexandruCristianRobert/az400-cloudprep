import {compile,explain} from './expression.mjs'

const main="eq(variables['Build.SourceBranch'], 'refs/heads/main')"
const success='and(succeeded(), '+main+')'
const branchTest="startsWith(variables['Build.SourceBranch'], 'refs/heads/release/')"
const exact="eq(dependencies.Verify.result, 'Succeeded')"
const auto="in(variables['Build.Reason'], 'IndividualCI', 'BatchedCI')"

export const missions=[
  {id:'guard',job:'Ship',title:'Protect the main branch',theme:'3.4',
    goal:'Deploy from main only. Accept success with or without issues. Stop if Verify fails or the run is canceled.',
    starter:main,solution:success,
    hint:'The existing expression checks the branch. What happened to the default rule about the previous job?',
    rule:'A custom condition replaces the default. Combine branch and job status with and().'},
  {id:'report',job:'PublishReport',title:'Keep the failure report',theme:'3.2',
    goal:'Publish results on every branch, even when tests fail. Skip the report when the pipeline is canceled. Verify always starts in this exercise.',
    starter:'always()',solution:'succeededOrFailed()',
    hint:'always() includes cancellation. Which job status function covers both success and failure?',
    rule:'Reports and releases serve different purposes. Keep evidence of failed tests even when the release stops.'},
  {id:'release',job:'Stage',title:'Include release branches',theme:'3.5',
    goal:'Stage builds from main or branches under release/. Accept success with or without issues. Block failures and cancellations. A branch called release-old must stay out.',
    starter:success,solution:'and(succeeded(), or('+main+', '+branchTest+'))',
    hint:'Group both branch tests inside or(). Require a slash after release so a similarly named branch stays out.',
    rule:'Keep the success check outside the alternatives. If it only guards main, a failed release branch can still get through.'},
  {id:'strict',job:'Promote',title:'Allow clean CI runs only',theme:'3.8',
    goal:'Promote main only on IndividualCI or BatchedCI. Require a clean Succeeded result. Block partial success and cancellation, including cancellation after Verify has finished.',
    starter:'and(succeeded(), '+main+', '+auto+')',
    solution:'and(succeeded(), '+exact+', '+main+', '+auto+')',
    hint:'Read dependencies.Verify.result for the exact result. A job that already succeeded can still be followed by a run cancellation.',
    rule:'succeeded() includes SucceededWithIssues. Test the dependency result explicitly for a stricter release policy.'}
]

// Keep variables realistic for these sample builds. A PR merge ref, a tag
// named main and a misleading release prefix catch common false positives.
const samples=[
  ['refs/heads/main','IndividualCI'],['refs/heads/feature/search','IndividualCI'],
  ['refs/heads/release/2.1','BatchedCI'],['refs/heads/release-old','IndividualCI'],
  ['refs/heads/main','BatchedCI'],['refs/heads/main','Schedule'],['refs/heads/main','Manual'],
  ['refs/tags/main','Manual'],['refs/pull/42/merge','PullRequest'],['refs/heads/fix/main','BatchedCI'],
  ['refs/heads/release/hotfix','IndividualCI'],['refs/heads/maintenance','IndividualCI'],
  ['refs/heads/main','BuildCompletion'],['refs/heads/main','ResourceTrigger'],
  ['refs/heads/main-old','BatchedCI'],['refs/heads/prerelease/2.1','IndividualCI'],
  ['refs/tags/release/2.1','IndividualCI'],['refs/heads/release/2.1','Manual'],
  ['refs/heads/release/2.1','Schedule'],['refs/heads/release/2.1','ResourceTrigger']
]
const outcomes=[
  ['Succeeded',false],['Failed',false],['SucceededWithIssues',false],
  ['Canceled',true],['Succeeded',true],['Failed',true],['SucceededWithIssues',true]
]
export const fixtures=samples.flatMap(([branch,reason])=>outcomes.map(([status,canceled])=>({branch,reason,status,canceled})))

function target(id,{branch,reason,status,canceled}) {
  if(canceled) return [false,status==='Canceled'?'Verify was canceled. This policy requires the next job to stay off.':'Verify finished first, then the run was canceled. Its result is still '+status+', but the next job must stop.']
  if(id==='report') return [true,status==='Failed'?'Failed tests are exactly when the report matters.':'The run is still active. Reports are required on all branches.']
  if(status==='Failed') return [false,'Verify failed. A matching branch alone cannot authorize this job.']
  if(branch!=='refs/heads/main'&&!(id==='release'&&branch.startsWith('refs/heads/release/')))
    return [false,id==='release'?'Only the exact main ref and branches under refs/heads/release/ qualify.':'Match the full refs/heads/main ref. Similar names and tags do not qualify.']
  if(id==='strict') {
    if(status!=='Succeeded') return [false,'This policy excludes SucceededWithIssues even though succeeded() accepts it.']
    if(!['IndividualCI','BatchedCI'].includes(reason)) return [false,'The trigger is '+reason+'. Only individual or batched CI may promote.']
    return [true,'A clean CI build of main meets every requirement.']
  }
  return [true,status==='SucceededWithIssues'?'This policy accepts a partially successful job and the branch matches.':'The branch qualifies and Verify succeeded.']
}
export function checkMission(mission,text) {
  const tree=compile(text)
  const rows=fixtures.map((input,index)=>{
    const [expected,why]=target(mission.id,input)
    const trace=explain(tree,input)
    return {index,input,expected,why,...trace,match:trace.value===expected}
  })
  const errors=rows.filter(r=>!r.match)
  return {rows,errors,passed:!errors.length}
}
