import React,{useState} from 'react'
import {ArrowRight,ChevronRight,NotebookPen,RotateCcw} from 'lucide-react'
import {Inline,useApp,Filter,DomainIcon} from '../shared'
import {localDay,reviewIds} from '../engine.mjs'
import {shortDate,priorities,queue,focusedIds} from './planner.mjs'
import {handoffs} from './course.mjs'
import {remedy} from './remedies.mjs'

import {Note} from './Note'
import {Answers,Brief,Evidence,Explanation} from '../practice/Question'

function Example({q}) {
  const {state}=useApp()
  const record=state.records[q.id]
  const attempt=record?.example||state.history.flatMap(h=>h.items).find(i=>i.id===q.id&&i.selected.length)
  const item={id:q.id,order:attempt?.order||q.o.map((_,i)=>i),selected:attempt?.selected||[]}
  const [shown,open]=useState(false)
  return <details onToggle={e=>open(e.currentTarget.open)}>
    <summary>Show explanation</summary>
    {shown&&<div className="cp-review-item sp-worked-answer">
      {record?.example&&<p>Reviewing your earlier attempt on {shortDate(record.example.day)}.</p>}
      <Brief q={q} compact/>
      <Evidence exhibit={q.exhibit}/>
      <div className="cp-response"><Answers {...{q,item}} show/></div>
      {attempt?<Explanation {...{q,item}} withNote={false}/>:<p><Inline text={q.e}/></p>}
    </div>}
  </details>
}

export function RecallReport() {
  const {state,bank}=useApp()
  const stats=priorities(bank,state)
  const seen=stats.reduce((n,r)=>n+r.seen,0)
  const retained=stats.reduce((n,r)=>n+r.retained,0)
  const solved=stats.filter(r=>r.incident?.solved).length
  const checked=stats.filter(r=>r.ready).length
  return <section className="panel sp-list">
    <div className="between wrap"><h2>Independent recall</h2><a href="#/study/review" className="link">Review notebook <ChevronRight size={16}/></a></div>
    <p>{solved} of 19 guided cases solved. You also finished an independent check on {checked} of those topics.</p>
    <div className="sp-retained"><strong>{retained}</strong> of {seen} practiced questions answered correctly again on a later due date.</div>
    <p>Early repeats count as practice. A new miss returns the question to review. Reading, guided help and self-assessment stay separate from recall.</p>
    <details><summary>Evidence by topic</summary>
      {stats.map(t=><a key={t.id} href={'#/study/'+t.id} className="line"><DomainIcon id={t.id[0]}/>
        <span>{handoffs[t.id]}<small>{t.check?'Last check '+t.check.score+'/'+t.check.count:'No check yet'} · {t.retained} recalled later · {t.wrong} to correct</small></span><ChevronRight size={16}/></a>)}
    </details>
  </section>
}

export function Notebook() {
  const {bank,state,start}=useApp()
  const [filter,choose]=useState('')
  const [group,select]=useState('mistakes')
  const today=localDay()
  const due=queue(bank,state,today)
  const selected=reviewIds(bank,state.records)
  const oral=Object.keys(state.oral).filter(k=>state.oral[k]===-1&&(!filter||k.startsWith(filter)))
  const pool=bank.questions.filter(q=>!filter||q.th===filter||q.th.startsWith(filter+'.'))
  const groups={
    mistakes:pool.filter(q=>{const r=state.records[q.id];return r&&(r.unsure||!r.right||(r.hits<r.tries&&!r.retained))}),
    unsure:pool.filter(q=>state.records[q.id]?.unsure),
    due:pool.filter(q=>due.includes(q.id)),
    notes:pool.filter(q=>state.notes?.[q.id]),
    later:pool.filter(q=>selected.has(q.id)&&state.records[q.id]?.due>today)
  }
  const questions=groups[group].sort((a,b)=>(state.records[a.id]?.due||'').localeCompare(state.records[b.id]?.due||''))
  const ready=questions.filter(q=>due.includes(q.id))
  const ids=(['mistakes','due'].includes(group)?ready:questions).slice(0,10).map(q=>q.id)
  const launch=quiz=>start({...quiz,mode:'retry',fromNotebook:true})
  return <div className="stack">
    <section className="panel sp-list">
      <div className="between wrap"><h2>Review notebook</h2>
        {!!ids.length&&<button className="primary" onClick={()=>launch({title:'From your notebook',ids})}><RotateCcw size={17}/>Practice {ids.length}{['mistakes','due'].includes(group)?' due':''}</button>}
      </div>
      <p>Review keeps one question per skill plus every mistake and unsure answer until you recall it later. Write down the clue you missed, then try again on the scheduled day.</p>
      <div className="between wrap">
        <select value={group} aria-label="Review status" onChange={e=>select(e.target.value)}>
          {Object.entries({mistakes:'To revisit',unsure:'Marked unsure',due:'Due now',notes:'My rules',later:'Scheduled'}).map(([k,label])=><option key={k} value={k}>{label} ({groups[k].length})</option>)}
        </select>
        <Filter value={filter} change={choose} topics/>
      </div>
      {!questions.length&&<div className="sp-empty"><NotebookPen size={25}/>
        <h3>{group==='notes'?'No rules saved here':'No questions in this view'}</h3>
        <p>{group==='notes'?'You can save a rule from an explanation after checking an answer.':'Try a different filter or do a short practice set.'}</p>
        <a className="link" href="#/practice">Choose practice <ArrowRight size={16}/></a>
      </div>}
      {questions.map(q=>{
        const r=state.records[q.id]
        const fresh=focusedIds(bank,state,q.th,6).filter(id=>id!==q.id&&!state.records[id]).slice(0,3)
        return <details className="sp-item" key={q.id}>
          <summary><small>{handoffs[q.th]} · {!selected.has(q.id)?'Practice anytime':r?.due<=today?'Due now':'Due '+shortDate(r.due)}</small><Inline text={q.q}/></summary>
          {state.notes?.[q.id]&&<p className="sp-draft">{state.notes[q.id]}</p>}
          <div className="row">
            <button className="secondary" onClick={()=>launch({ids:[q.id],title:handoffs[q.th]})}>Retry question</button>
            {!!fresh.length&&<button className="link" onClick={()=>launch({ids:fresh,title:handoffs[q.th]})}>Try {fresh.length} new <ArrowRight size={16}/></button>}
            <a className="link" href={remedy(q).href}>{remedy(q).title} <ArrowRight size={16}/></a>
          </div>
          <Example q={q}/>
          <Note id={q.id}/>
        </details>
      })}
    </section>
    {oral.length>0&&<section className="panel sp-list">
      <h2>Explain again</h2>
      <p>You marked these prompts “Revisit later” in recall or voice practice. They come first next time you practice the topic.</p>
      {oral.map(key=>{
        const [id,n]=key.split('-')
        const card=bank.lessons[id]?.recall[n]
        return card&&<a className="line" key={key} href={'#/study/'+id+'/recall'}>
          <span><small>{handoffs[id]}</small>{card.prompt}</span><ChevronRight size={16}/>
        </a>
      })}
    </section>}
    <RecallReport/>
  </div>
}
