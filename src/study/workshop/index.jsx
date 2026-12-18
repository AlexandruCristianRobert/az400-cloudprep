import React, {useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,Check,CheckCircle2,ChevronDown,CircleDashed,CircleX,FileCode2,Lightbulb,Play,RotateCcw} from 'lucide-react'
import {useApp} from '../../shared'
import {units} from '../course.mjs'
import {workshops} from './catalog.mjs'
import {changeWorkshop,workshopProgress} from './model.mjs'
import {RunTrace} from './RunTrace'
import './workshop.css'

function CodeLine({line}) {
  const key=line.match(/^(\s*(?:- )?[\w.-]+:)(.*)$/)
  if(key) return <><b>{key[1]}</b>{key[2]}</>
  return line.trim().startsWith('#')?<i>{line}</i>:line
}

function Editor({workshop:w,edit}) {
  const fixed=w.before.split('\n')
  const changed=w.edits[edit].yaml.split('\n')
  const lines=[...fixed,...changed,...(w.after?.split('\n')||[])]
  return <section className="pw-source" aria-label="Pipeline excerpt">
    <div className="pw-file"><FileCode2 size={18}/>{w.file||'azure-pipelines.yml'}</div>
    <pre aria-label="Current YAML">{lines.map((line,i)=>{
      const active=i>=fixed.length&&i<fixed.length+changed.length
      return <span className={active?'pw-active':''} key={i}>
        <span aria-hidden="true">{i+1}</span><span><CodeLine line={line}/>{i<lines.length-1?'\n':''}</span>
      </span>
    })}</pre>
    <p>{w.context}</p>
    <details className="pw-hint pw-example">
      <summary><BookOpen size={17}/>Walk through an example<ChevronDown size={16}/></summary>
      <pre>{w.example.yaml}</pre>
      <p>{w.example.why}</p>
    </details>
  </section>
}

function Prediction({workshop:w,progress:p,change}) {
  const first=w.events[0]
  return <section className="pw-predict">
    <h3>Predict the first run</h3>
    <p>{w.question}</p>
    <strong className="pw-input">{w.input||first.label}</strong>
    <div className="pw-picks" role="group" aria-label="Predicted outcome">
      {w.outcomes.map((text,i)=><button key={text} aria-pressed={p.prediction===i}
        onClick={()=>change('predict',i)}>{text}</button>)}
    </div>
    <button className="primary" disabled={p.prediction===null} onClick={()=>change('run')}>
      <Play size={16}/>Run original YAML
    </button>
    <small>Then edit the highlighted lines and test all {w.events.length} inputs.</small>
  </section>
}

function Patches({workshop:w,progress:p,change}) {
  const first=w.before.split('\n').length+1
  const last=first+w.edits[p.edit].yaml.split('\n').length-1
  return <section className="pw-patches">
    <div className="pw-between">
      <h3>Replace {last===first?'line '+first:'lines '+first+'–'+last}</h3>
      {p.edit!==0&&<button className="link" onClick={()=>change('edit',0)}><RotateCcw size={14}/>Original</button>}
    </div>
    <div role="group" aria-label="YAML replacements" className="pw-choices">
      {w.edits.slice(1).map((patch,i)=><button key={patch.yaml} aria-pressed={p.edit===i+1}
        onClick={()=>change('edit',i+1)}>
        <span className="pw-radio"/><code>{patch.yaml}</code>
      </button>)}
    </div>
    <div className="pw-between">
      <button className="primary" disabled={p.edit===p.last} onClick={()=>change('run')}>
        <Play size={16}/>Run checks
      </button>
      <small>{p.edit===p.last?'Select a different version to run.':'YAML changed. Run to verify.'}</small>
    </div>
  </section>
}

function Results({workshop:w,progress:p}) {
  const {rows}=p
  const failed=rows.findIndex(row=>!row.pass)
  const [detail,choose]=useState(Math.max(0,failed))
  const prediction=w.outcomes[p.prediction]
  return <section className="pw-results" aria-label="Run results">
    {p.last===0&&<div className="pw-observation">
      {prediction===rows[0].actual?
        <>You correctly predicted <b>{prediction}</b>. The first check still needs a fix.</>:
        <>You predicted <b>{prediction}</b>. The first run produced <b>{rows[0].actual}</b>.</>}
    </div>}
    <div className="pw-between">
      <h3>{p.edit===p.last?'Run '+p.runs:'Previous run'}</h3>
      <strong className={failed<0?'pw-good':'pw-bad'}>
        {rows.filter(r=>r.pass).length} of {rows.length} checks passed
      </strong>
    </div>
    <div className="pw-trace">
      {rows.map((row,i)=>{
        const Icon=row.pass?CheckCircle2:CircleX
        return <div key={i} style={{'--pw-order':i}}>
          <button aria-expanded={detail===i} onClick={()=>choose(i===detail?-1:i)}>
            <Icon className={row.pass?'pw-good':'pw-bad'} size={19} aria-label={row.pass?'Passed':'Failed'}/>
            <span>{row.label}<small>Expected {row.expected}{row.expectedEffect&&' · '+row.expectedEffect}</small></span>
            <b className={row.pass?'pw-good':'pw-bad'}>{row.actual}{row.effect&&<span>{row.effect}</span>}</b>
            <ChevronDown size={16}/>
          </button>
          {detail===i&&<><RunTrace row={row}/><p>{row.why}</p></>}
        </div>
      })}
    </div>
    {!p.passed&&<small>{p.last!==p.edit?'The results above belong to the previous YAML.':'Inspect a failed check, then replace the highlighted YAML.'}</small>}
  </section>
}

function Transfer({workshop:w,progress:p,change}) {
  return <section className="pw-transfer">
    <div><h3>Apply the fix to a new case</h3>
      <p>{w.transfer}</p>
    </div>
    <div className="pw-choices" role="group" aria-label="Interpret the change">
      {w.answers.map((a,i)=><button key={i} aria-pressed={p.answer===i} onClick={()=>change('answer',i)}>
        <span className="pw-radio"/>{a.text}
      </button>)}
    </div>
    <div className="pw-notice" role="status" aria-atomic="true">
      {p.answer!==null&&<p className="pw-correction">{w.answers[p.answer].why} Try another explanation.</p>}
    </div>
  </section>
}

function Finished({workshop:w,progress:p,change}) {
  const {state}=useApp()
  const group=units.find(unit=>unit.workshops?.includes(w.id))
  const nextId=group?.workshops.find(id=>id!==w.id&&!state.workshops?.[id]?.solved)
  const next=workshops.find(item=>item.id===nextId)
  return <section className="pw-finish">
    <div>
      <h3><CheckCircle2 size={21}/>Workshop solved</h3>
      <div className="pw-recap">
        <small>Follow-up question</small>
        <p>{w.transfer}</p>
        <small>Your answer</small>
        <strong>{w.answers[p.answer].text}</strong>
        <p>{w.answers[p.answer].why}</p>
      </div>
    </div>
    <div>
      {next?<a className="primary" href={'#/study/workshop/'+next.id}>{next.title}<ArrowRight size={17}/></a>:
        <a className="primary" href="#/study">Back to study path<ArrowRight size={17}/></a>}
      <div className="row">
          {w.id==='conditions'&&<a className="link" href="#/study/write/guard">Write your own condition <ArrowRight size={16}/></a>}
        <a className="link" href={'#/practice/'+w.theme}>Practice this topic</a>
        <button className="link" onClick={()=>change('replay')}><RotateCcw size={14}/>Try again</button>
      </div>
    </div>
  </section>
}

function Lab({workshop:w}) {
  const {state,update}=useApp()
  const p=workshopProgress(w,state.workshops?.[w.id])
  const [destination,setDestination]=useState(w.id)
  const focus=useRef(null)
  const result=useRef(null)
  const finished=useRef(null)
  const heading=useRef(null)
  useLayoutEffect(()=>{heading.current.focus({preventScroll:true})},[])
  useLayoutEffect(()=>{
    const node=focus.current?.current
    if(node) {
      node.focus({preventScroll:true})
      node.scrollIntoView({block:node===result.current||node.offsetHeight>innerHeight?'start':'nearest'})
      focus.current=null
    }
  })
  const change=(action,index)=>{
    if(action==='run') focus.current=result
    if(action==='answer'&&w.answers[index].correct) focus.current=finished
    if(action==='replay') focus.current=heading
    update(prev=>({workshops:{...prev.workshops,
      [w.id]:changeWorkshop(w,prev.workshops?.[w.id],action,index)}}))
  }
  const props={workshop:w,progress:p,change}
  const step=p.done?3:p.passed?2:p.last===null?0:1
  return <div className="pw-lab">
    <div className="pw-between pw-top">
      <a className="back" href="#/study"><ArrowLeft size={17}/>Study path</a>
      <form onSubmit={event=>{event.preventDefault();location.hash='/study/workshop/'+destination}}>
        <select aria-label="Choose a workshop" value={destination} onChange={event=>setDestination(event.target.value)}>
          {workshops.map((item,i)=><option value={item.id} key={item.id}>
            {i+1}. {item.title}{state.workshops?.[item.id]?.solved?' ✓':''}
          </option>)}
        </select>
        <button className="secondary" disabled={destination===w.id}>Open</button>
      </form>
    </div>
    <div className="pw-heading">
      <div>
        <small>Pipeline workshop {workshops.indexOf(w)+1} of {workshops.length} · Local simulation</small>
        <h2 tabIndex={-1} ref={heading}>{w.title}</h2>
      </div>
      <ol className="pw-steps" aria-label="Workshop progress">
        {['Predict','Debug','Apply'].map((name,i)=><li key={name}
          aria-current={i===step?'step':undefined} className={i<step?'pw-complete':''}>
          {i<step?<Check size={18} aria-label="Completed"/>:i===step?<span/>:<CircleDashed size={17}/>}{name}
        </li>)}
      </ol>
    </div>
    <p className="pw-task">{w.task}</p>
    <div className={'pw-bench'+(step===1?' pw-debug':'')}>
      <Editor workshop={w} edit={p.edit}/>
      <div className="pw-column">
        {!step?<Prediction {...props}/>:<div ref={result} role="group" aria-label={'Run '+p.runs+' results'} tabIndex={-1}>
          <Results key={p.runs} {...props}/>
        </div>}
        {!p.passed&&<details className="pw-hint">
          <summary><Lightbulb size={17}/>Show a hint<ChevronDown size={16}/></summary><p>{w.hint}</p>
        </details>}
      </div>
      {step===1&&<Patches {...props}/>}
      {step===2&&<Transfer {...props}/>}
      {step===3&&<div className="pw-wrapup" ref={finished} tabIndex={-1}><Finished {...props}/></div>}
    </div>
    <div className="pw-foot row">
      <a className="link" href={'#/study/'+w.theme}>Review lesson {w.theme}</a>
      {w.sources.map(([label,href])=><a className="link" key={href} href={href} target="_blank" rel="noreferrer">
        {label}<ArrowUpRight size={15}/>
      </a>)}
    </div>
  </div>
}

export default function Workshop({id}) {
  const w=workshops.find(item=>item.id===id)
  if(!w) return <a className="back" href="#/study"><ArrowLeft size={17}/>Study path</a>
  return <Lab key={id} workshop={w}/>
}
