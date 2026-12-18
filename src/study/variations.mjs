// Follow-up predictions reuse the original context and change one decisive
// constraint. In particular, turn a tempting answer into the correct one.
export const variations={
  yaml:{
    caption:'Azure Pipelines · successful tests on a feature branch',
    rule:"condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))",
    warn:undefined,
    prompt:'The repaired condition is in place. Tests passed on feature/cart. Does Deploy run?',
    right:1,result:'Skipped',
    why:'succeeded() is true now, but refs/heads/feature/cart does not equal refs/heads/main. Both checks are required.'},
  runners:{
    caption:'Agent pool · the freed agent is now a match',
    rule:'A → online Linux agent\nB → online Windows agent\nC → needs Windows',
    prompt:'C is independent of B. An eligible Windows agent and one parallel slot are free. Can C start?',
    right:0,result:'Ready',
    why:'C has a matching agent, an available slot and no dependency on the failed job.'},
  release:{
    caption:'Canary · maximum error rate 2%',
    rule:'Stable   90 errors / 9,500 requests\nCanary   10 errors /   500 requests',
    prompt:'All other gates pass. The rule stops only rates above 2%. Expand now?',
    right:0,result:'Expand',
    why:'10 divided by 500 is exactly 2%. This policy allows equality. A rule requiring less than 2% would stop here.'},
  packages:{
    caption:'Azure Artifacts · code changed after QA',
    rule:'QA passed   → commit 81, version 2.4.0\nFix merged  → commit 82, no package yet',
    prompt:'The fix must ship. Which action includes the change and keeps the original version intact?',
    options:['Build 2.4.1','Promote 2.4.0'],right:0,result:'New build',
    why:'Promoting 2.4.0 would ship commit 81. Publish a new version for 82 and put that version through QA before promoting it.'},
  infra:{
    caption:'Bicep · deploying the network',
    rule:"resource net 'Microsoft.Network/virtualNetworks@2024-05-01' = {\n  name: 'hub'\n  location: 'westeurope'\n  // network properties omitted\n}",
    prompt:'The declaration no longer says existing. Does the deployment now manage this network?',
    right:0,result:'Managed',
    why:'The resource is now declared for deployment. Preview the actual changes with what-if before applying the template.'},
  identity:{
    caption:'GitHub Actions · exact subject comparison',
    rule:'Credential   …:environment:production\nJob token    …:environment:production',
    prompt:'Both subject prefixes and suffixes now match exactly. Does the subject check pass?',
    right:0,result:'Match',
    why:'The subjects match. You still need the right issuer, audience and permissions. A matching subject alone cannot grant access.'},
  git:{
    caption:'Private branch · unpublished changes',
    rule:'A — B   ← local scratch branch\nKeep the changes from B staged.',
    nodes:['Edit','Commit','Move HEAD'],
    prompt:'Remove B from the tip and keep its changes staged. No one else has this branch.',
    options:['Revert B','Reset --soft to A'],right:1,result:'Soft reset',
    why:'A soft reset moves the branch pointer while preserving the index and working tree. A revert would add an inverse commit.'},
  teams:{
    caption:'Board · same ticket, different clock',nodes:['Created','Done','Lead time'],
    prompt:'Measure from creation to completion instead. How long was the lead time?',
    right:0,result:'5 days',
    why:'From Monday at 09:00 to Saturday at 09:00 is five days. Lead time includes the wait before work started.'},
  gates:{
    caption:'Pull request · exposed credential',
    rule:'settings.json  +1 active API key\nNo dependency changes',
    prompt:'Which scan looks for the exposed credential?',
    right:1,result:'Secret',
    why:'Secret scanning can detect supported credentials. Revoke or rotate the exposed key immediately. Removing a line alone leaves the key usable.'},
  signals:{
    caption:'KQL · filter before grouping',nodes:['Rows','Filter','Groups'],
    rule:'requests\n| where success == false\n| summarize n = count() by name',
    prompt:'Will this query count failed requests separately for each name?',
    right:0,result:'Yes',
    why:'The success column is still available at the filter. Only failed requests enter the count for each name.'},
  mock:{
    caption:'Practice strategy · a longer review',
    rule:'40 questions  ·  80 minutes\nReserve 20 minutes for review',
    prompt:'Keep that review time free. How long can the first 20 questions take at an even pace?',
    options:['30 minutes','40 minutes'],right:0,result:'30 min',
    why:'You have 60 minutes to answer 40 questions. At 90 seconds per question, the first 20 take 30 minutes.'},
  repair:{
    caption:'Azure Pipelines · only the deployment step',
    rule:'Tests failed. Reports published.\nProduction must stay unchanged.',
    nodes:['Tests','Report','Deploy'],
    prompt:'Which job condition skips deployment after a failure?',
    options:['succeededOrFailed()','succeeded()'],right:1,result:'Skipped',
    why:'Only succeeded() requires success here. succeededOrFailed() would also allow the failed test result.'},
  final:{
    caption:'Recall · an in-job pause',
    rule:'The team wants a manual pause inside an agentless YAML job.\nPipeline editors may configure it.',
    nodes:['Commit','Job','Pause'],
    prompt:'Which mechanism is defined inside the YAML job?',
    options:['Environment approval','ManualValidation task'],right:1,result:'Task',
    why:'ManualValidation runs in an agentless job. Use a resource check for an approval that pipeline authors must not be able to remove.'}
}
