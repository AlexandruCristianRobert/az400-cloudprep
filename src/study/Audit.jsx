import React,{useState} from 'react'
import {Check,ArrowRight,RotateCcw} from 'lucide-react'
import {useApp} from '../shared'
import {Evidence} from '../practice/Question'
import {evaluateAudit,packageTrace} from './pipeline.mjs'

export function Audit({exhibit}) {
  const {state,update}=useApp()
  const answers=state.audit||{}
  const [selected,select]=useState(()=>Math.max(0,exhibit.rows.findIndex((_,i)=>!(i in answers))))
  const [status,risk]=exhibit.rows[selected]
  const result=evaluateAudit(status,risk)
  const revealed=typeof answers[selected]==='boolean'
  const save=value=>update(s=>({audit:{...s.audit,[selected]:value}}))
  return <section className="sp-audit">
    <strong>Predict the Audit job</strong>
    <p>Inspect must pass and output high. A validation step fails Inspect if the output is missing.</p>
    <div className="sp-audit-runs" role="group" aria-label="Test runs">
      {exhibit.rows.map((row,i)=><button key={i} aria-pressed={i===selected} onClick={()=>select(i)}>
        Run {i+1} {i in answers&&<Check size={14} aria-label="Tried"/>}
      </button>)}
    </div>
    <div className="sp-audit-rule"><span>Inspect · {status}</span><span>Output · {risk}</span></div>
    <pre>success AND (risk = high)</pre>
    <div className="row" role="group" aria-label="Will Audit run?">
      {[true,false].map((run,i)=><button className="secondary" key={i} aria-pressed={answers[selected]===run}
        onClick={()=>save(run)}>{run?'Run Audit':'Skip Audit'}</button>)}
    </div>
    <div role="status">{revealed&&<>
      <div className="sp-audit-values"><span>Success · {String(result.success)}</span>
        <span>High · {String(result.high)}</span><ArrowRight size={16}/><b>{result.run?'Run':'Skip'}</b></div>
      <p><b>{result.run===answers[selected]?'Correct. ':'Check the rule. '}</b>{result.cause}</p>
      {selected<exhibit.rows.length-1?<button className="link" onClick={()=>select(selected+1)}>Try next run <ArrowRight size={15}/></button>:
        <button className="link" onClick={()=>{update({audit:{}});select(0)}}><RotateCcw size={15}/>Reset runs</button>}
    </>}</div>
    <details><summary>Compare all four outcomes</summary><Evidence exhibit={exhibit}/></details>
  </section>
}

export function Trace({step,index,picked,last}) {
  const {exhibit,trace}=packageTrace(step,index,picked)
  const show=picked===last&&trace
  return <div className="sp-package">
    <Evidence exhibit={exhibit}/>
    <div aria-live="polite">
      {show?<div className={'sp-io'+(last!==step.correct?' sp-stop-run':'')}>
        <small>Simulated result</small>
        <ol>{trace.map((text,i)=><li key={i}>{i>0&&<ArrowRight size={15}/>}<code>{text}</code></li>)}</ol>
      </div>:<small>{trace?'Previewing the selected change. Check your decision to trace the result.':'Choose an answer to preview the changed YAML.'}</small>}
    </div>
  </div>
}
