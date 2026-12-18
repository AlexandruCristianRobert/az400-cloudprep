// These models run on synthetic data. They never call a cloud account or execute user code.
import {dispatch,releaseBranch,permissions} from './workflows.mjs'

export const pipeline = {
  id:'factory',title:'Beat the build deadline',focus:'Pipeline scheduling',theme:'3.4',reference:'jobs',
  levels:[
    {name:'Join the checks',minutes:[4,5,7,3,2],limit:15,slots:2,
      goal:'Finish in 15 minutes using at most two agents. Deploy must wait for Unit, Integration and Scan to pass.',
      start:{slots:2,serial:true,scanAfter:false,gates:['Unit']},
      hint:'Integration can use the compiled build directly. A free agent does not guarantee that another job has passed.'},
    {name:'Clear the queue',minutes:[6,7,9,5,3],limit:18,slots:3,
      goal:'Finish in 18 minutes with at most three agents. Keep every check upstream of Deploy.',
      start:{slots:1,serial:false,scanAfter:true,gates:['Unit','Integration','Scan']},
      hint:'Count how many checks need to overlap to fit the nine minutes between Build and Deploy.'},
    {name:'Scan the tested build',minutes:[8,6,6,7,2],limit:23,slots:2,requireScanAfter:true,
      goal:'Use at most two agents. Scan must depend on Integration. Deploy must wait for all checks and finish within 23 minutes.',
      start:{slots:3,serial:true,scanAfter:false,gates:['Unit','Scan']},
      hint:'A dependency can be indirect. If Scan requires Integration and Deploy requires Scan, Integration already gates the release.'}
  ]
}
export const checks=['Unit','Integration','Scan']

// Queue the earliest eligible job first. Ties follow declaration order.
// All jobs take one identical worker. The dependency list is acyclic by construction.
export function planBuild(level,config) {
  const edges={
    Build:[],Unit:['Build'],Integration:[config.serial?'Unit':'Build'],
    Scan:[config.scanAfter?'Integration':'Build'],Deploy:config.gates.length?config.gates:['Build']
  }
  const names=Object.keys(edges)
  const agents=Array(config.slots).fill(0)
  const jobs={}
  while(Object.keys(jobs).length<names.length) {
    const startOn=Math.min(...agents)
    const ready=names.filter(name=>!jobs[name]&&edges[name].every(parent=>jobs[parent]))
    const earliest=name=>Math.max(startOn,...edges[name].map(parent=>jobs[parent].end))
    const [name]=ready.sort((a,b)=>earliest(a)-earliest(b))
    const start=earliest(name)
    const agent=agents.indexOf(startOn)
    const end=start+level.minutes[names.indexOf(name)]
    agents[agent]=end
    jobs[name]={name,start,end,agent:agent+1,needs:edges[name]}
  }
  const depends=(child,parent)=>edges[child].some(name=>name===parent||depends(name,parent))
  const missing=checks.filter(check=>!depends('Deploy',check))
  const elapsed=Math.max(...agents)
  const issues=[]
  if(missing.length) issues.push('Deploy could run even if '+missing.join(' or ')+' failed. Require every check, directly or through another dependency.')
  if(level.requireScanAfter&&!depends('Scan','Integration')) issues.push('Scan needs a successful Integration job first.')
  if(config.slots>level.slots) issues.push('The budget covers at most '+level.slots+' agents.')
  if(elapsed>level.limit) issues.push('The pipeline exceeds its deadline by '+(elapsed-level.limit)+' min. Look for independent work that can overlap.')
  return {jobs:names.map(name=>jobs[name]),elapsed,issues}
}

export const release={
  id:'airfield',title:'Control the canary',focus:'Progressive delivery',theme:'3.5',reference:'3.5',
  levels:[
    {name:'First flight',requests:10000,min:400,signals:[[0.4,330],[0.6,410]],
      goal:'Launch the check-in API. Expand through each stage when the sample is large enough and healthy. Roll back immediately if a guardrail fails.',
      hint:'Use the candidate’s own numbers. Progress one stage at a time.'},
    {name:'A misleading average',requests:20000,min:500,signals:[[0.3,380],[1.6,460]],
      goal:'Roll out the baggage API under the same policy. A low combined failure rate may hide errors on one version.',
      hint:'Calculate the failed proportion within the candidate population, even if overall errors look low.'},
    {name:'Quiet departures',requests:4000,min:400,signals:[[0.5,340],[0.5,390],[0.2,720]],
      goal:'Observe the night schedule release. Accumulate enough candidate requests at each stage. A guardrail breach always takes precedence over collecting more data.',
      hint:'Two 5% windows may be needed. Check p95 separately from errors, and start a fresh sample after changing traffic.'}
  ]
}
export const trafficSteps=[0,5,25,100]

export function assessRollout(level,windows) {
  const last=windows.at(-1)
  if(!last) return {next:5,reason:'Start with the smallest nonzero traffic share.'}
  const sample=windows.filter(w=>w.share===last.share).reduce((sum,w)=>sum+w.count,0)
  if(last.failures*100>=last.count||last.p95>500) {
    return {next:0,sample,reason:last.p95>500?'Candidate p95 exceeds 500 ms.':'Candidate failures reached or exceeded 1%.'}
  }
  if(sample<level.min) return {next:last.share,sample,reason:'Keep this share until at least '+level.min+' candidate requests have been observed at this stage.'}
  return {next:trafficSteps[trafficSteps.indexOf(last.share)+1],sample,reason:'Both guardrails pass and the sample is large enough. Advance one stage.'}
}

export function routeTraffic(level,windows,share) {
  const {next,reason}=assessRollout(level,windows)
  if(share!==next) return {windows,error:reason}
  if(share===100||share===0) {
    return {windows,finished:true,message:reason+(share===0?' Stable now serves all requests.':' The new build now serves all requests.')}
  }
  const [rate,p95]=level.signals[windows.length]
  const count=level.requests*share/100
  const failures=Math.round(count*rate/100)
  const stableFailures=Math.round((level.requests-count)*0.001)
  return {windows:[...windows,{share,count,failures,p95,stableFailures}]}
}

export const logs={
  id:'server',title:'Find the failing service',focus:'KQL investigation',theme:'5.2',reference:'apprequests',
  levels:[
    {name:'Count the failures',goal:'Count stored failed rows by operation name in the last 15 minutes. Use the row count, even when sampling is present.',
      target:{minutes:15,status:'failed',aggregate:'count()',group:'Name'},
      hint:'Use Success == false and count the rows that survive your time filter.'},
    {name:'Correct for sampling',goal:'Estimate the number of failed requests per application role over the last 30 minutes. Include requests represented by sampled rows.',
      target:{minutes:30,status:'failed',aggregate:'sum(ItemCount)',group:'AppRoleName'},
      hint:'The number of rows can differ from the represented request count. Inspect ItemCount.'},
    {name:'Locate slow successes',goal:'For successful requests in the last 10 minutes, compute the arithmetic mean of recorded durations per operation name. Give every stored row equal weight.',
      target:{minutes:10,status:'ok',aggregate:'avg(DurationMs)',group:'Name'},
      hint:'Limit the rows to successful requests before computing the average duration in milliseconds.'}
  ]
}
export const samples=[
  [1,'Search','catalog',true,160,1],
  [2,'Payment','checkout',false,2700,5],
  [3,'Order','checkout',true,580,2],
  [4,'Payment','checkout',true,1500,1],
  [5,'Search','catalog',false,815,1],
  [6,'Search','catalog',true,220,3],
  [7,'Payment','checkout',false,2900,10],
  [8,'Order','checkout',true,350,2],
  [9,'Payment','checkout',true,900,2],
  [11,'Search','catalog',true,2100,1],
  [14,'Order','checkout',false,1380,2],
  [18,'Lookup','profile',false,720,4],
  [23,'Search','catalog',false,1100,2],
  [28,'Payment','checkout',false,3400,5],
  [42,'Lookup','profile',false,1900,10]
].map(([age,Name,AppRoleName,Success,DurationMs,ItemCount])=>({age,Name,AppRoleName,Success,DurationMs,ItemCount}))

export const queryFields={
  minutes:[5,10,15,30,60],
  status:['all','failed','ok'],
  aggregate:['count()','sum(ItemCount)','avg(DurationMs)'],
  group:['Name','AppRoleName']
}
export const initialQuery={minutes:60,status:'all',aggregate:'count()',group:'AppRoleName'}
export function toQuery({minutes,status,aggregate,group}) {
  const lines=['AppRequests','| where TimeGenerated >= ago('+minutes+'m)']
  if(status!=='all') lines.push('| where Success == '+(status==='ok'))
  lines.push('| summarize Value = '+aggregate+' by '+group)
  return lines.join('\n')
}

// Deliberately small grammar for this exercise. Parse data, never evaluate input.
export function parseQuery(text) {
  const [source,...pipes]=text.trim().replace(/;$/,'').split('|').map(s=>s.trim())
  if(source!=='AppRequests') throw Error('Start with AppRequests. Table and column names are case-sensitive.')
  const result={status:'all'}
  for(const clause of pipes){
    if(result.aggregate) throw Error('Keep summarize as the last operator in this exercise.')
    const time=clause.match(/^where\s+TimeGenerated\s*>=\s*ago\(\s*(\d+)m\s*\)$/)
    const success=clause.match(/^where\s+Success\s*==\s*(true|false)$/)
    const summary=clause.match(/^summarize\s+(?:Value\s*=\s*)?([a-z]+\(\s*\w*\s*\))\s+by\s+(Name|AppRoleName)$/)
    if(time&&!result.minutes&&queryFields.minutes.includes(Number(time[1]))) result.minutes=Number(time[1])
    else if(success&&result.status==='all') result.status=success[1]==='true'?'ok':'failed'
    else if(summary&&queryFields.aggregate.includes(summary[1].replace(/\s+/g,''))) {
      result.aggregate=summary[1].replace(/\s+/g,'')
      result.group=summary[2]
    } else throw Error('Check “'+clause.slice(0,65)+'”. Use one time filter, an optional Success filter and one supported summary.')
  }
  if(!result.minutes||!result.aggregate) throw Error('Include a TimeGenerated filter and a summarize operator with a grouping column.')
  return result
}

export function runQuery(query,rows=samples) {
  const selected=rows.filter(row=>row.age<=query.minutes&&(query.status==='all'||(query.status==='ok')===row.Success))
  const groups=Object.groupBy(selected,row=>row[query.group])
  const values=Object.entries(groups).map(([name,data])=>{
    const value=query.aggregate==='count()'?data.length:query.aggregate==='sum(ItemCount)'?
      data.reduce((sum,row)=>sum+row.ItemCount,0):data.reduce((sum,row)=>sum+row.DurationMs,0)/data.length
    return [name,value]
  })
  return {values,selected}
}

export const simulations=[pipeline,release,logs,dispatch,releaseBranch,permissions]
