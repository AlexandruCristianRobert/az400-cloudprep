import React,{useState,useRef,useLayoutEffect} from 'react'
import {ArrowRight,ArrowUpRight,CheckCircle2,Play,RotateCcw,GitBranch,ChevronLeft,ChevronRight,Lightbulb,FileCode2} from 'lucide-react'
import {useApp,Back} from '../../shared'
import {missions,checkMission,fixtures} from './missions.mjs'
import './conditions.css'

const label=row=>row.input.branch+' · '+row.input.reason+' · '+row.input.status+(row.input.canceled&&row.input.status!=='Canceled'?' then canceled':'')
const outcome=v=>v?'Run':'Skip'

function Results({report,mission,again}) {
  const {rows,errors,passed}=report
  const [all,seeAll]=useState(passed)
  const [i,choose]=useState(0)
  const list=all?rows:errors
  const current=list[i]
  function move(n) {choose((n+list.length)%list.length)}
  const next=missions[missions.indexOf(mission)+1]
  return <section className={'expr-results panel'+(passed?' expr-win':'')}>
    <div className="between wrap">
      <h3 role="status">{rows.length-errors.length} of {rows.length} checks passed</h3>
      {!passed&&<button className="link" onClick={()=>{seeAll(!all);choose(0)}}>{all?'Show failures':'Show all runs'}</button>}
    </div>
    {passed&&<div className="expr-success">
      <strong><CheckCircle2 size={18}/> This condition matches every sample.</strong>
      <p>{mission.rule}</p>
      <div className="row">
        <a className="link" href="#/study">Back to today <ArrowRight size={15}/></a>
        {next&&<a className="link" href={'#/study/write/'+next.id}>Next challenge <ArrowRight size={15}/></a>}
        <button className="link" onClick={again}>Try from memory</button>
      </div>
    </div>}
    <div className="between">
      <strong>{all?'Run':'Mismatch'} {i+1} of {list.length}</strong>
      <div className="row">
        <button title="Previous run" className="icon" disabled={list.length===1} onClick={()=>move(i-1)}><ChevronLeft/></button>
        <button title="Next run" className="icon" disabled={list.length===1} onClick={()=>move(i+1)}><ChevronRight/></button>
      </div>
    </div>
    <select aria-label="Inspect a run" value={i} onChange={event=>choose(+event.target.value)}>
      {list.map((r,n)=><option value={n} key={r.index}>{r.match?'✓ ':'✕ '}{label(r)}</option>)}
    </select>
    <div aria-live="polite">
      <div className="expr-path">
        <span><GitBranch size={16}/> {current.input.branch}</span>
        <small>{current.input.reason}</small>
      </div>
      <div className="expr-verdict">
        <span>Verify<b>{current.input.status}</b></span>
        <ArrowRight size={16}/>
        <span>{mission.job}<b className={current.match?'expr-yes':'expr-no'}>{outcome(current.value)}</b></span>
        <span>Expected<b>{outcome(current.expected)}</b></span>
      </div>
      {current.input.canceled&&<p>Pipeline canceled</p>}
      <p>{current.why}</p>
    </div>
    <details open={!passed}>
      <summary>Trace the expression</summary>
      <ol className="expr-trace">{current.steps.map((s,n)=><li key={n}>
        <code>{s.text}</code><span>{s.skipped?'Skipped':String(s.value)}</span>
      </li>)}</ol>
      <small>and() stops at the first false test. or() stops at the first true test.</small>
    </details>
  </section>
}

const snippets=[
  "variables['Build.SourceBranch']", "variables['Build.Reason']", 'dependencies.Verify.result',
  'succeeded()', 'failed()', 'canceled()', 'succeededOrFailed()', 'always()',
  'and()', 'or()', 'not()', 'eq()', 'ne()', 'in()', 'notIn()', 'startsWith()', 'endsWith()', 'contains()'
]
function Editor({mission:m}) {
  const {state,update}=useApp()
  const key='write-'+m.id
  const progress=state.workshops?.[key]
  const [text,change]=useState(progress?.input??m.starter)
  const [last,record]=useState(null)
  const [show,reveal]=useState(false)
  const [hint,help]=useState(false)
  const editor=useRef(null)
  const title=useRef(null)
  const result=useRef(null)
  useLayoutEffect(()=>{title.current.focus({preventScroll:true})},[])
  useLayoutEffect(()=>{
    if(last&&!last.error) {
      result.current.focus({preventScroll:true})
      const box=result.current.getBoundingClientRect()
      if(box.top<0||box.top>innerHeight/2) result.current.scrollIntoView({block:'start'})
    }
  },[last])
  function edit(value) {change(value);record(null)}
  function reset(value) {
    edit(value);reveal(false);help(false)
    editor.current.focus()
  }
  function insert(snippet) {
    const field=editor.current
    const {selectionStart:a,selectionEnd:b}=field
    if(text.length-b+a+snippet.length>800) return
    const offset=a+snippet.length-Number(snippet.endsWith('()')&&!/^(succeeded|failed|canceled|always)/.test(snippet))
    edit(text.slice(0,a)+snippet+text.slice(b))
    field.focus()
    requestAnimationFrame(()=>field.setSelectionRange(offset,offset))
  }
  function run() {
    try {
      const report=checkMission(m,text)
      record({...report,number:(progress?.runs||0)+1})
      update(s=>({workshops:{...s.workshops,[key]:{solved:!!progress?.solved||report.passed,input:text,runs:(progress?.runs||0)+1}}}))
      reveal(false)
    } catch(error) {
      if(!(error instanceof SyntaxError)) throw error
      record({error})
      editor.current.focus()
      editor.current.setSelectionRange(error.column-1,error.column)
    }
  }
  return <div className="expr-content">
    <section className="expr-compose">
      <div className="expr-goal">
        <small>Azure Pipelines · Job conditions</small>
        <h2 tabIndex="-1" ref={title}>{m.title}</h2><p>{m.goal}</p>
      </div>
      <div className="expr-editor">
        <span><FileCode2 size={17}/>azure-pipelines.yml</span>
        <pre>{'- job: '+m.job+'\n  dependsOn: Verify\n  condition: >-'}</pre>
        <textarea value={text} ref={editor} spellCheck={false} autoCorrect="off" autoCapitalize="none" maxLength={800}
          aria-label="Condition expression" aria-invalid={!!last?.error} aria-describedby={last?.error?'expr-error':'expr-help'}
          placeholder="Write the condition here" onChange={event=>edit(event.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run()}}}/>
        {last?.error&&<p id="expr-error" role="alert">Character {last.error.column} · {last.error.message}</p>}
        <div className="between wrap">
          <button type="button" className="primary" onClick={run}><Play size={16}/>Test condition</button>
          <button type="button" className="link" onClick={()=>reset(m.starter)}><RotateCcw size={15}/>Restore starter</button>
        </div>
      </div>
      <small id="expr-help">Ctrl or ⌘ + Enter to test. This browser saves your last test when the expression is valid.</small>
      <details className="expr-keys">
        <summary>Insert a variable or function</summary>
        <p>Use single quotes for strings. Compare two values of the same type. This exercise accepts the functions below, plus true and false.</p>
        <p>These examples use lowercase branch names. Azure expressions such as eq() ignore case. Git can treat main and MAIN as different branches.</p>
        <div className="row">{snippets.map(s=><button type="button" key={s} onClick={()=>insert(s)}>{s}</button>)}</div>
      </details>
      <div className="row">
        <button className="link" aria-expanded={hint} onClick={()=>help(!hint)}><Lightbulb size={17}/>{hint?'Hide hint':'Show hint'}</button>
        {hint&&<button className="link" aria-expanded={show} onClick={()=>reveal(!show)}>{show?'Hide example':'See one solution'}</button>}
      </div>
      {hint&&<p>{m.hint}</p>}
      {show&&hint&&<div className="expr-solution"><code>{m.solution}</code><p>{m.rule}</p></div>}
    </section>
    <div className="expr-right" tabIndex="-1" ref={result}>
      {last&&!last.error?<Results key={last.number} report={last} mission={m} again={()=>reset('')}/>:
        <section className="panel expr-results">
          <h3>Test against {fixtures.length} runs</h3>
          <p>Trace one condition from <b>Verify</b> to <b>{m.job}</b>. Try the starter first, inspect a mismatch, then change the expression.</p>
          <div className="expr-samples">{[0,1,2,4,14,21,51].map(index=><div key={index}>
            <code>{fixtures[index].branch}</code><small>{fixtures[index].status}{index===4?' then canceled':''}</small>
          </div>)}</div>
          <p>One stage, two jobs. The parent stage is running. Verify always starts. The model tests eligibility for the next job, including a cancellation after Verify.</p>
        </section>}
    </div>
  </div>
}
export default function ConditionLab({id}) {
  const {state}=useApp()
  const mission=missions.find(m=>m.id===id)||missions[0]
  return <div className="sp-study expr-lab stack">
    <div className="between wrap"><Back to="study/workshop">YAML workshop</Back>
      <a className="link" href="#/study/workshop/conditions">Try a guided example <ArrowRight size={15}/></a>
    </div>
    <div className="expr-steps">{missions.map((m,i)=><a key={m.id} href={'#/study/write/'+m.id} aria-current={m===mission?'step':undefined}>
      {state.workshops?.['write-'+m.id]?.solved?<CheckCircle2 size={16} aria-label="Solved"/>:i+1} · {m.job}
    </a>)}</div>
    <Editor mission={mission} key={mission.id}/>
    <div className="expr-foot row">
      <small>This simulation evaluates a subset of Azure expressions locally. It cannot run a pipeline or validate a YAML file.</small>
      <a className="link" href="https://learn.microsoft.com/en-us/azure/devops/pipelines/process/conditions?view=azure-devops" target="_blank" rel="noreferrer">Job conditions <ArrowUpRight size={15}/></a>
      <a className="link" href="https://learn.microsoft.com/en-us/azure/devops/pipelines/process/expressions?view=azure-devops" target="_blank" rel="noreferrer">Expression reference <ArrowUpRight size={15}/></a>
    </div>
  </div>
}
