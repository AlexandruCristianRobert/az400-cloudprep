// Short predictions illustrate the constraint for the day. They're deliberately
// separate from graded questions and delayed recall.
export const openers={
  yaml:{
    caption:'Azure Pipelines · steps in one job on main',nodes:['Build','Tests','Deploy'],warn:1,
    rule:"condition: eq(variables['Build.SourceBranch'],\n              'refs/heads/main')",
    prompt:'Tests failed. With this condition, does Deploy run?',
    options:['It runs','It skips'],right:0,result:'Runs',
    why:'The branch still matches. This custom condition replaced the default success check. Combine the comparison with succeeded() to block this release.',
    fix:"condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))",
    corrected:'Skipped'
  },
  runners:{
    caption:'Agent pool · independent jobs, two slots',nodes:['Job A','Job B','Job C'],warn:1,
    rule:'A → online Linux agent\nB → online Windows agent\nC → needs macOS',
    prompt:'B failed and its Windows agent is free. Can C start?',
    options:['Yes','No'],right:1,result:'Waiting',
    why:'A free parallel slot lets another eligible job run. You still need an online agent matching the job’s macOS requirement.'},
  release:{
    caption:'Canary · maximum error rate 2%',nodes:['Stable','5% traffic','Gate'],metrics:true,
    rule:'Stable   90 errors / 9,500 requests\nCanary   15 errors /   500 requests',
    prompt:'The gate applies to the canary alone. Expand traffic?',
    options:['Expand','Stop'],right:1,result:'Stop',
    why:'The canary has a 3% error rate. Combining both populations would hide the regression in the new version.'},
  packages:{
    caption:'Azure Artifacts · release candidate',nodes:['Build','Test','Release'],
    rule:'Build 81   →   package 2.4.0\nQA passed →   package 2.4.0',
    prompt:'Which action releases the exact package QA tested?',
    options:['Promote to a view','Rebuild it'],right:0,result:'Promote',
    why:'Promotion changes who can discover the existing package through a view. Versions are immutable, and rebuilding could change the bytes.'},
  infra:{
    caption:'Bicep · shared infrastructure',nodes:['Preview','Network','App'],
    rule:"resource net 'Microsoft.Network/virtualNetworks@2024-05-01' existing = {\n  name: 'hub'\n}",
    prompt:'The app reads net.id. Does this declaration redeploy the network?',
    options:['Yes','No'],right:1,result:'Reference',
    why:'The existing declaration references the resource at its scope. It contributes no create or update operation for that network.'},
  identity:{
    caption:'GitHub Actions · token exchange',nodes:['Request','Compare','Trust'],metrics:true,
    rule:'Credential   …:ref:refs/heads/main\nJob token    …:environment:production',
    prompt:'Both refer to the same repository. Does an exact subject check pass?',
    options:['Yes','No'],right:1,result:'Rejected',
    why:'The environment changed the subject. Configure trust for the actual environment subject and control which branches can deploy to that environment.'},
  git:{
    caption:'Protected main · shared history',nodes:['A','B','C'],
    rule:'A — B — C   ← main\n    ↑ bug    ↑ keep this fix',
    prompt:'B is an ordinary commit. Undo B and preserve the published history.',
    options:['Revert B','Reset to A'],right:0,result:'Revert',
    why:'Revert records a new change that undoes B. Resolve any conflicts with C and test the result before merging.'},
  teams:{
    caption:'Board · elapsed days',nodes:['Created','Started','Cycle time'],metrics:true,
    rule:'Created  Mon 09:00\nStarted  Thu 09:00\nDone     Sat 09:00',
    prompt:'Cycle time starts when work begins. How long was it?',
    options:['5 days','2 days'],right:1,result:'2 days',
    why:'Thursday to Saturday is two days. The three-day wait before work started contributes to lead time.'},
  gates:{
    caption:'Pull request · new dependency',nodes:['Change','Review','Merge'],metrics:true,
    rule:'package-lock.json  +1 dependency\nKnown critical advisory for that version',
    prompt:'Which check targets the newly introduced vulnerability?',
    options:['Dependency review','Secret scanning'],right:0,result:'Block',
    why:'Dependency review compares the proposed package change with known vulnerabilities. Secret scanning looks for exposed credentials.'},
  signals:{
    caption:'KQL · request telemetry',nodes:['Rows','Groups','Filter'],metrics:true,
    rule:'requests\n| summarize n = count() by name\n| where success == false',
    prompt:'Can this filter select failed requests after that summarize?',
    options:['Yes','No'],right:1,result:'Error',
    why:'The summary keeps name and n. Filter the original request rows on success before counting them.'},
  mock:{
    caption:'Practice strategy · 80 minutes',nodes:['Start','Plan','Q20'],metrics:true,
    rule:'40 questions  ·  80 minutes\nReserve 10 minutes for review',
    prompt:'At an even pace, when should you finish question 20?',
    options:['35 minutes','40 minutes'],right:0,result:'35 min',
    why:'You have 70 working minutes after reserving review time. Half of those 70 minutes is 35. This timing is for the local mock.'},
  repair:{
    caption:'Release repair · steps in one job',nodes:['Tests','Result','Publish'],warn:0,
    rule:'Tests failed. Keep the report.\nBlock production on test failure.',
    prompt:'Use succeededOrFailed() on which Azure Pipelines step?',
    options:['Deployment','Publish results'],right:1,result:'Yes',
    why:'The failed test is exactly when you need its report. Keep a success requirement on the production deployment.'},
  final:{
    caption:'Recall · Azure Pipelines',nodes:['Commit','Build','Approval'],
    rule:'Production requires approval.\nYAML authors must not control the gate.',
    prompt:'Who should configure the approval on the production environment?',
    options:['Environment owner','YAML author'],right:0,result:'Owner',
    why:'Resource administrators control approvals and checks outside the YAML. Make the deployment stage consume the protected environment.'}
}
