// Each day is anchored in a release decision. Topic ids are CloudPrep ids.
export const units=[
  {id:'yaml', title:'Stop a failed release',topics:['3.4'],workshops:['dependencies','conditions'],simulation:'factory',
    goal:'Trace a run from Build to Deploy. Decide whether the production job can run, then test a safer rule.'},
  {id:'runners',title:'Get a reliable test result',topics:['3.3','3.2'],workshops:['triggers','actions'],
    goal:'Choose an agent that can run the job, trigger the correct checks and keep test failures visible.'},
  {id:'release',title:'Roll out a change safely',topics:['3.5','3.6'],workshops:['canary','slots'],simulation:'airfield',incident:'harbor',
    goal:'Choose between a canary and a slot swap. Decide when to halt traffic and what rollback can recover.'},
  {id:'packages',title:'Ship the artifact you tested',topics:['3.1','3.8'],workshops:['expressions'],
    goal:'Keep package versions distinct, promote the tested build and repair a slow or unreliable pipeline.'},
  {id:'infra',title:'Preview an infrastructure change',topics:['3.7','3.9'],incident:'power',
    goal:'Read a proposed change, separate configuration drift from deployment and reference existing resources in Bicep.'},
  {id:'identity',title:'Deploy without stored credentials',topics:['4.1','4.2'],simulation:'access',incident:'vault',
    goal:'Choose an identity, scope its permissions and diagnose a rejected token exchange.'},
  {id:'git',title:'Recover a release branch',topics:['2.1','2.2'],simulation:'circuit',incident:'rail',
    goal:'Protect main, preserve shared history and take the smallest safe hotfix into production.'},
  {id:'teams',title:'Find the wait in a delivery',topics:['1.1','1.2','1.3'],simulation:'depot',incident:'launch',
    goal:'Link the request to its release, calculate where time went and send useful updates to the right team.'},
  {id:'gates',title:'Keep unsafe changes out',topics:['4.3'],workshops:['checks'],
    goal:'Choose the scan for a particular risk. Protect production approvals from changes to the YAML file.'},
  {id:'signals',title:'Trace a slow request',topics:['5.1','5.2'],simulation:'server',incident:'observatory',
    goal:'Route alerts, read telemetry and write a KQL query that locates the slow dependency.'}
]
export const finish=[
  {id:'mock',title:'Rehearse under time pressure',topics:[],goal:'Work across all five domains. Flag uncertain answers, then explain the misses before you retry.'},
  {id:'repair',title:'Revisit the hardest decisions',topics:[],goal:'Use your recent mistakes to choose a focused repair. Then try a different problem without hints.'},
  {id:'final',title:'One last recall check',topics:[],goal:'Keep this session light. Retrieve a few key decisions, check the exam arrangements and leave time to rest.'},
]
export const examDay={id:'exam',title:'Exam day',topics:[],goal:'Check the time and instructions in your appointment confirmation. Leave any new material for another day.'}
export const openDay={id:'open',title:'Study at your own pace',topics:[],goal:'Pick a review set or choose a lesson to keep practicing.'}

export const themes=units.flatMap(u=>u.topics)
export const writing={
  yaml:['guard','Protect the main branch','Add the missing success check.'],
  runners:['report','Keep the failure report','Publish evidence after a failed test.'],
  release:['release','Include release branches','Distinguish a release path from a similar name.'],
  packages:['strict','Allow clean CI runs only','Keep partial success and manual runs out.']
}
export const diagnostic=['path-filter','join','rollout-match','image-digest','failed-tests','reset-vote','flow-delay','connection','oidc-permission','kql-time'].map(k=>'cp-'+k)
export const handoffs={
  '1.1':'Trace a bug to production','1.2':'Measure delivery time','1.3':'Communicate a release',
  '2.1':'Protect the merge','2.2':'Recover Git history','3.1':'Promote a package',
  '3.2':'Keep failed tests visible','3.3':'Select an agent','3.4':'Read pipeline YAML',
  '3.5':'Select a rollout','3.6':'Deploy and recover','3.7':'Inspect a preview',
  '3.8':'Diagnose a slow build','3.9':'Reference shared resources',
  '4.1':'Scope access','4.2':'Use federation','4.3':'Select the right scan',
  '5.1':'Route an alert','5.2':'Trace a request'
}
export const prerequisites={'3.2':'2.1','3.6':'3.5','3.8':'3.1','3.9':'3.7','4.2':'4.1','5.2':'5.1'}
export const labUrl=lab=>'#/labs/'+lab.slug+'/'+(lab.index+1)
export const ms={
  assessment:'https://aka.ms/AZ400-PA',
  demo:'https://aka.ms/examdemo',
  exam:'https://learn.microsoft.com/en-us/credentials/certifications/exams/az-400/',
  duration:'https://learn.microsoft.com/en-us/credentials/support/exam-duration-exam-experience',
  scores:'https://learn.microsoft.com/en-us/credentials/certifications/exam-scoring-reports'
}
