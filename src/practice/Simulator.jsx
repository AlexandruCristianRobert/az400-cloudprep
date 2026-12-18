import React, {useState} from 'react'
import {ArrowRight,BookOpen,Check,ChevronRight,CircleCheck,Lightbulb,Plane,Play,RotateCcw} from 'lucide-react'
import {Back,useApp} from '../shared'
import {NextStep,useDay} from '../study/Plan'
import {checks,planBuild,routeTraffic,trafficSteps,assessRollout,initialQuery,queryFields,parseQuery,toQuery,runQuery,samples} from './simulations.mjs'
import {Evidence,Reference} from './Question'
import {Illustration} from './Illustration'
import './simulator.css'
import {Board,Branch,Access} from './Workflows.jsx'

function Toggle({title,checked,change}) {
  return <label className="sim-toggle"><input type="checkbox" checked={checked} onChange={event=>change(event.target.checked)}/>{title}</label>
}

function Build({level,draft,edit,report}) {
  const config=draft.config||level.start
  const {jobs,elapsed,issues}=planBuild(level,config)
  const {serial,slots,scanAfter,gates}=config
  const change=patch=>edit({...draft,config:{...config,...patch}})
  const end=Math.max(elapsed,level.limit)
  return <>
    <div className="sim-grid">
      <section className="sim-controls">
        <h3>Pipeline settings</h3>
        <label>Available agents
          <select value={slots} onChange={e=>change({slots:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select>
        </label>
        <fieldset><legend>After Build</legend>
          <Toggle title="Integration waits for Unit" checked={serial} change={serial=>change({serial})}/>
          <Toggle title="Scan waits for Integration" checked={scanAfter} change={scanAfter=>change({scanAfter})}/>
        </fieldset>
        <fieldset><legend>Deploy waits for</legend>
          {checks.map(name=><Toggle key={name} title={name} checked={gates.includes(name)}
            change={on=>change({gates:on?[...gates,name]:gates.filter(x=>x!==name)})}/>)}
        </fieldset>
      </section>
      <section className="sim-output">
        <div className="between wrap">
          <h3>Run timeline</h3>
          <strong aria-live="polite">{elapsed} min / {level.limit} min</strong>
        </div>
        <div className="sim-timeline">
          {jobs.map(job=><div key={job.name}>
            <div className="between"><strong>{job.name}</strong><small>Agent {job.agent} · {job.start}–{job.end} min</small></div>
            <div className="sim-track" aria-hidden="true">
              <span style={{left:job.start/end*100+'%',width:(job.end-job.start)/end*100+'%'}}/>
              <i style={{left:level.limit/end*100+'%'}}/>
            </div>
          </div>)}
        </div>
        <div className="between"><small>0 min</small><small className="sim-deadline">Deadline at {level.limit} min</small><small>{end} min</small></div>
        <p>Each job uses one agent. Ties follow the order shown. A job that finishes early only blocks deployment on failure if it is a dependency.</p>
        <details><summary>View Azure Pipelines dependencies</summary>
          <pre>{'jobs:\n'+jobs.map(job=>'- job: '+job.name+'\n  dependsOn: ['+job.needs.join(', ')+']\n  # steps omitted').join('\n')}</pre>
        </details>
      </section>
    </div>
    <button className="primary" onClick={()=>report(!issues.length,issues.length?issues.join(' '):
      'Every required check gates deployment. The pipeline finishes in '+elapsed+' minutes using '+slots+' agents within the budget.')}>
      <Play size={16}/>Check schedule
    </button>
  </>
}

const rate=(n,total)=>(100*n/total).toFixed(2)+'%'
function Canary({level,draft,edit,report}) {
  const {windows=[],share=0,finished=false}=draft
  const last=windows.at(-1)
  const sample=assessRollout(level,windows).sample||0
  function apply() {
    const next=routeTraffic(level,windows,share)
    if(next.error) return report(false,next.error)
    if(next.finished) return report(true,next.message,{...draft,finished:true})
    edit({windows:next.windows,share})
  }
  return <>
    <div className="sim-grid">
      <section className="sim-controls">
        <h3>Release policy</h3>
        <ol className="sim-policy">
          <li>Expand from 5% to 25% to 100%. Choose 0% to roll back.</li>
          <li>Hold each stage for at least {level.min} candidate requests. Repeat the same share if needed.</li>
          <li>Roll back if any candidate window has 1% or more failures or p95 above 500 ms.</li>
        </ol>
        <label>Next traffic share
          <select disabled={finished} value={share} onChange={event=>edit({...draft,share:Number(event.target.value)})}>
            {trafficSteps.map(step=><option value={step} key={step}>{step}%{step===0?' · Roll back':step===100?' · Full release':''}</option>)}
          </select>
        </label>
        <small>Each simulated window lasts five minutes and serves {level.requests.toLocaleString('en-US')} requests.</small>
      </section>
      <section className="sim-output">
        <h3>{finished?'Final traffic':'Proposed traffic'}</h3>
        <div className="sim-airways">
          <div className="row"><Plane size={20}/>Stable <strong>{100-share}%</strong></div>
          <div className="sim-track"><span style={{width:100-share+'%'}}/></div>
          <div className="row"><Plane size={20}/>Candidate <strong>{share}%</strong></div>
          <div className="sim-track"><span style={{width:share+'%'}}/></div>
        </div>
        {last?<div aria-live="polite" className="sim-report">
          <h3>Latest observation at {last.share}%</h3>
          <div className="sim-readings">{[
            ['Candidate failures',rate(last.failures,last.count)],
            ['Overall failures',rate(last.failures+last.stableFailures,level.requests)],
            ['Candidate p95',last.p95+' ms'],['Stage sample',sample+' / '+level.min]
          ].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
        </div>:<p>The stable version currently serves every request. Choose your first traffic share, then apply it to observe the new version.</p>}
      </section>
    </div>
    {!finished&&<button className="primary" onClick={apply}><Play size={16}/>Apply traffic split</button>}
    {!!windows.length&&<Evidence exhibit={{type:'table',title:'Observed candidate traffic',headings:['Window','Share','Failed / served','p95'],
      rows:windows.map((w,i)=>[(i+1)*5+' min',w.share+'%',w.failures+' / '+w.count,w.p95+' ms'])}}/>}
  </>
}

const labels={minutes:'Time window',status:'Status',aggregate:'Measure',group:'Group by'}
const optionText={all:'All requests',failed:'Failed requests',ok:'Successful requests'}
function Query({level,draft,edit,report}) {
  const {fields=initialQuery,source=null,ran=null}=draft
  const manual=source!==null
  const [notice,warn]=useState('')
  const result=ran?runQuery(ran):null
  function change(patch) {
    warn('')
    edit({...draft,ran:null,...patch})
  }
  function parse() {
    if(!manual) return fields
    try {return parseQuery(source)} catch (error) {warn(error.message)}
  }
  function run() {
    const query=parse()
    if(!query) return
    const mismatches=Object.keys(labels).filter(key=>query[key]!==level.target[key])
    const ok=mismatches.length===0
    const message=ok?'The result matches the investigation. Compare the output with the highlighted source rows.':
      'The query ran. Revisit '+mismatches.map(key=>labels[key].toLowerCase()).join(', ')+'. Check the source rows against the task.'
    report(ok,message,{...draft,ran:query})
  }
  return <>
    <div className="sim-grid sim-query">
      <section className="sim-controls">
        <div className="between wrap"><h3>Request query</h3>
          <button className="link" onClick={()=>{
            if(manual) {
              const next=parse()
              if(next) change({fields:next,source:null})
            } else change({source:toQuery(fields)})
          }}>{manual?'Use builder':'Edit KQL'}</button>
        </div>
        {manual?<label>KQL editor<textarea spellCheck="false" value={source} onChange={e=>change({source:e.target.value})}/></label>:
          <div className="sim-fields">{Object.entries(queryFields).map(([field,options])=>
            <label key={field}>{labels[field]}
              <select value={fields[field]} onChange={e=>change({fields:{...fields,[field]:field==='minutes'?Number(e.target.value):e.target.value}})}>
                {options.map(value=><option key={value} value={value}>{field==='minutes'?value+' minutes':optionText[value]||value}</option>)}
              </select>
            </label>)}</div>}
        {manual?<details><summary>Supported syntax</summary>
          <p>Use the AppRequests table, one time filter for 5, 10, 15, 30 or 60 minutes and an optional Success filter. Summarize with count(), sum(ItemCount) or avg(DurationMs) by Name or AppRoleName.</p>
          <pre>{toQuery(initialQuery)}</pre>
          <button className="link" onClick={()=>change({source:null})}>Discard edits and use builder</button>
        </details>:<pre>{toQuery(fields)}</pre>}
        {manual&&notice&&<p role="alert">{notice}</p>}
      </section>
      <section className="sim-output">
        <h3>Query results</h3>
        {result?<div aria-live="polite">
          <p>{result.selected.length} of {samples.length} stored rows matched.</p>
          <Evidence exhibit={{type:'chart',title:ran.aggregate+' by '+ran.group,values:result.values,unit:ran.aggregate==='avg(DurationMs)'?'ms':''}}/>
        </div>:<p>Build a query or edit the KQL directly. Run it against the local sample below to see the grouped results.</p>}
        <small>This exercise supports a subset of KQL. It uses synthetic workspace data and a fixed observation time.</small>
      </section>
    </div>
    <button className="primary" onClick={run}><Play size={16}/>Run query</button>
    <details className="sim-samples">
      <summary>Source rows · AppRequests</summary>
      <small>Age is minutes before the query. Duration is in milliseconds. ItemCount is the number of requests represented by a row.</small>
      <div role="region" aria-label="AppRequests sample" tabIndex={0}>
        <table><thead><tr>{['Age','Name','AppRoleName','Success','DurationMs','ItemCount'].map(key=><th key={key}>{key}</th>)}</tr></thead>
          <tbody>{samples.map(row=><tr key={row.age} className={result?.selected.includes(row)?'included':''}>
            <td>{result?.selected.includes(row)&&<Check size={14} aria-label="Included"/>}{row.age}m</td>
            <td>{row.Name}</td><td>{row.AppRoleName}</td><td>{String(row.Success)}</td><td>{row.DurationMs}</td><td>{row.ItemCount}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>
  </>
}

const labs={factory:Build,airfield:Canary,server:Query,depot:Board,circuit:Branch,access:Access}
export function Simulator({sim}) {
  const {bank,state,update}=useApp()
  const {tasks}=useDay()
  const assigned=tasks.some(t=>t.key==='sim:'+sim.id)
  const progress=state.simulations?.[sim.id]||{}
  const index=progress.index||0
  const level=sim.levels[index]
  const Exercise=labs[sim.id]
  const entry=progress[index]||{}
  const draft=entry.draft||{}
  const [hint,show]=useState(false)
  const feedback=React.useRef(null)
  const save=patch=>update(prev=>({simulations:{...prev.simulations,[sim.id]:{...progress,...patch}}}))
  function navigate(i) {
    save({index:i})
    show(false)
    window.scrollTo(0,0)
  }
  function edit(next){
    save({[index]:{...entry,draft:next,result:null}})
  }
  function report(ok,message,next=draft) {
    save({[index]:{draft:next,solved:entry.solved||ok,result:{ok,message}}})
    requestAnimationFrame(()=>feedback.current?.scrollIntoView({block:'nearest'}))
  }
  const done=sim.levels.filter((_,i)=>progress[i]?.solved).length
  const last=index===sim.levels.length-1
  const next=last?sim.levels.findIndex((_,i)=>!progress[i]?.solved):index+1
  return <div className="cp-simulator stack">
    <div className="between wrap">
      <Back to="practice/simulations">Simulations</Back>
      {assigned&&<a href="#/study" className="link">Today’s plan <ArrowRight size={16}/></a>}
      <span className="row"><CircleCheck size={17}/>{done} / {sim.levels.length} solved</span>
    </div>
    <div className="sim-heading">
      <Illustration scene={sim}/>
      <div><small>{sim.focus}</small><h2>{sim.title}</h2></div>
    </div>
    <div className="sim-levels" role="group" aria-label="Choose a challenge">
      {sim.levels.map(({name},i)=><button key={i} aria-pressed={i===index} onClick={()=>navigate(i)}>
        {progress[i]?.solved?<Check size={16} aria-label="Solved"/>:(i+1)+'. '}{name}
      </button>)}
    </div>
    <section className="panel sim-task">
      <div className="sim-goal">
        <h3>{level.name}</h3>
        <p>{level.goal}</p>
        <div className="row">
          <button className="link" aria-expanded={hint} onClick={()=>show(!hint)}>
            <Lightbulb size={16}/>{hint?'Hide hint':'Show hint'}
          </button>
          <button className="link" onClick={()=>{edit({});show(false)}}><RotateCcw size={15}/>Reset challenge</button>
        </div>
        {hint&&<p className="sim-hint">{level.hint}</p>}
      </div>
      <Exercise key={index} {...{level,draft,edit,report}}/>
      {entry.result&&<div ref={feedback} className={'feedback '+(entry.result.ok?'correct':'wrong')} role="status">
        <strong>{entry.result.ok?'Challenge solved':'Try again'}</strong>
        <p>{entry.result.message}</p>
        {entry.result.ok&&(next>=0?
          <button className="link" onClick={()=>navigate(next)}>Next challenge <ChevronRight size={17}/></button>:
          <a className="link" href="#/practice/simulations">More simulations <ArrowRight size={17}/></a>)}
      </div>}
    </section>
    {assigned&&done===sim.levels.length&&<NextStep/>}
    <div className="between wrap">
      <a className="link" href={'#/study/'+sim.theme}><BookOpen size={16}/>{bank.topics[sim.theme].name}</a>
      <Reference id={sim.reference}/>
    </div>
  </div>
}
