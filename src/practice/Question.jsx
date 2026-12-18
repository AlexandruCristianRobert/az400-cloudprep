import React from 'react'
import {ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronUp, ListRestart, X} from 'lucide-react'
import {Inline, useApp} from '../shared'
import {Illustration} from './Illustration'
import {Note} from '../study/Note'
import {assignMatch, isAnswered, isRight, positional} from '../engine.mjs'

const letter=i=>String.fromCharCode(65+i)

export function narration(q,item,explain) {
  const clips=explain?[isRight(q,item.selected)?'correct':'incorrect']:positional(q)?[]:['choose-'+q.a.length]
  return {clips,quiz:{id:q.id,theme:q.th,order:item.order,explain,selected:item.selected}}
}

export function Evidence({exhibit:x}) {
  if(!x) return null
  const highlight=i=>x.focus?.includes(i)?'cp-highlight':undefined
  return <figure className={'cp-evidence cp-'+x.type}>
    <figcaption>{x.title}</figcaption>
    {x.type==='code'&&<pre>{x.focus?x.text.split('\n').map((line,i)=><span key={i} className={highlight(i)}>{line}{i<x.text.split('\n').length-1?'\n':''}</span>):x.text}</pre>}
    {x.type==='flow'&&<ol>{x.steps.map((step,i)=><li key={i}>
      {i>0&&<ArrowRight size={16}/>}<span>{step}</span>
    </li>)}</ol>}
    {x.type==='table'&&<table>
      <thead><tr>{x.headings.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{x.rows.map(([heading,...rest],i)=><tr key={i} className={highlight(i)}><th scope="row">{heading}</th>
        {rest.map((v,j)=><td key={j}>{v}</td>)}
      </tr>)}</tbody>
    </table>}
    {x.type==='chart'&&<dl>{x.values.map(([label,value])=><div key={label}>
      <dt>{label}</dt>
      <dd><span aria-hidden="true"><i style={{width:100*value/Math.max(1,...x.values.map(row=>row[1]))+'%'}}/></span>
        {value.toLocaleString('en-US')} {x.unit}
      </dd>
    </div>)}</dl>}
  </figure>
}

export function Brief({q,compact}) {
  const {bank}=useApp()
  const study=bank.caseById[q.study]
  if(!study) return null
  if(compact) return <details className="cp-brief compact">
    <summary><img width="80" height="45" src={'./practice/'+study.id+'.webp'} alt=""/><span>{study.title}<small>Case brief</small></span><ChevronDown size={18}/></summary>
    <p>{study.brief}</p>
    <Illustration scene={study} compact/>
  </details>
  return <div className="cp-brief">
    <Illustration scene={study}/>
    <div><strong>{study.title}</strong><p>{study.brief}</p></div>
  </div>
}

export function Stem({q}) {
  return <div className="cp-stem">
    <h3 className="stem"><Inline text={q.q}/></h3>
    <Evidence exhibit={q.exhibit}/>
  </div>
}

function Choices({item,q,show,select}) {
  const sequence=q.kind==='sequence'
  return <div className="options">{item.order.map((n,i)=>{
    const index=item.selected.indexOf(n)
    const selected=index>=0
    const correct=sequence?selected&&q.a[index]===n:q.a.includes(n)
    const result=show?(correct?' good':selected?' bad':''):selected?' picked':''
    return <button key={n} aria-pressed={selected} disabled={show} className={'option'+result} onClick={()=>select(n)}>
      <span className="letter">{letter(i)}</span><span><Inline text={q.o[n]}/></span>
      {selected && <small>{sequence?'Step '+(index+1):show?'Your answer':'Selected'}</small>}
      {show && correct && <Check aria-label={sequence?'Correct position':'Correct answer'} size={18}/>}
      {show && selected && !correct && <X aria-label={sequence?'Incorrect position':'Incorrect answer'} size={18}/>}
    </button>
  })}</div>
}

function Mapping({q,item,show,set}) {
  return <div className="cp-matches">
    {q.rows.map((label,i)=>{
      const choice=item.selected[i]
      const correct=choice===q.a[i]
      return <div key={label} className={show?correct?'cp-right':'cp-wrong':''}>
        {show?<><strong>{i+1}. {label}</strong>
          <div className="cp-answer">{correct?<Check size={17}/>:<X size={17}/>}
            {choice==null?'Unanswered':<Inline text={q.o[choice]}/>}</div>
          {!correct&&<small>Correct match · <Inline text={q.o[q.a[i]]}/></small>}</>:
          <label>{i+1}. {label}
            <select value={choice??''} onChange={event=>{
              const value=event.target.value
              set(assignMatch(item.selected,i,value===''?null:Number(value)))
            }}>
              <option value="">Select a match</option>
              {item.order.map((n,j)=><option key={n} value={n}>{letter(j)}. {q.o[n].replaceAll('`','')}</option>)}
            </select>
          </label>}
      </div>
    })}
  </div>
}

function Sequence({q,item,set,show}) {
  const list=item.selected
  function move(i,delta) {
    const next=[...list]
    next[i]=list[i+delta]
    next[i+delta]=list[i]
    set(next)
  }
  if(show) return <div className="cp-recap">
    <strong>Correct order</strong>
    <ol>{q.a.map((n,i)=>{
      const position=list.indexOf(n)
      return <li key={n}>
        <span><b>{letter(item.order.indexOf(n))}.</b> <Inline text={q.o[n]}/></span>
        <small className={position===i?'placed':'misplaced'}>
          {position===i?<Check size={16}/> : <X size={16}/>}
          {position===-1?'Skipped':'Your step '+(position+1)}
        </small>
      </li>
    })}</ol>
  </div>
  return <div className="cp-order">
    <div className="between">
      <strong aria-live="polite">Your order {list.length} / {q.o.length}</strong>
      <button className="link" disabled={!list.length} onClick={()=>set([])}><ListRestart size={16}/>Reset</button>
    </div>
    <ol>{list.map((n,i)=><li key={n}>
      <span>{i+1}. <Inline text={q.o[n]}/></span>
      <button className="icon" aria-label={'Move step '+(i+1)+' up'} disabled={!i} onClick={()=>move(i,-1)}><ChevronUp/></button>
      <button className="icon" aria-label={'Move step '+(i+1)+' down'} disabled={i===list.length-1} onClick={()=>move(i,1)}><ChevronDown/></button>
    </li>)}</ol>
  </div>
}

export function instruction(q) {
  if(q.kind==='sequence') return 'Select the steps in order. Select again to remove.'
  if(q.kind==='match') return 'Use each choice once. Reusing one swaps the matches.'
  return 'Choose '+q.a.length+(q.a.length===1?' answer':' answers')
}

export function Answers({q,item,show,set}) {
  if(q.kind==='match') return <Mapping {...{q,item,show,set}}/>
  function select(n) {
    if(item.selected.includes(n)) set(item.selected.filter(i=>i!==n))
    else if(q.kind==='single') set([n])
    else set([...item.selected,n])
  }
  return <>
    {(!show||q.kind!=='sequence')&&<Choices {...{item,q,show,select}}/>}
    {q.kind==='sequence'&&<Sequence {...{q,item,show,set}}/>}
    {!show && !positional(q) && item.selected.length>q.a.length&&
      <small role="alert">Deselect {item.selected.length-q.a.length} to keep {q.a.length} answers.</small>}
  </>
}

export function Reference({id}) {
  const {bank}=useApp()
  const url=bank.references[id]
  const source=new URL(url).hostname
  const name={'learn.microsoft.com':'Microsoft Learn','docs.github.com':'GitHub Docs','git-scm.com':'Git documentation'}[source]||source
  return <a className="link" href={url} target="_blank" rel="noreferrer">{name}<ArrowUpRight size={15}/></a>
}

export function Explanation({q,item,withNote=true}) {
  const right=isRight(q,item.selected)
  const misses=item.order.filter(n=>item.selected.includes(n)&&q.why?.[n])
  return <div className={'feedback '+(right?'correct':'wrong')} tabIndex={-1} role="status">
    <strong>{right?'Correct':isAnswered(q,item.selected)?'Not quite':item.selected.some(Number.isInteger)?'Incomplete':'Unanswered'}</strong>
    <p><Inline text={q.e}/></p>
    {misses.map(n=><p className="cp-why" key={n}>
      <b>Why option {letter(item.order.indexOf(n))} falls short</b>
      <Inline text={q.why[n]}/>
    </p>)}
    <div className="row">
      <a className="link" href={'#/study/'+q.th}><BookOpen size={16}/>Study this topic</a>
      <Reference id={q.reference}/>
    </div>
    {withNote&&<Note id={q.id}/>}
  </div>
}
