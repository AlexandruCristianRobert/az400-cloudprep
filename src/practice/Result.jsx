import React, {useState} from 'react'
import {CheckCircle2, CircleX, Flag, RotateCcw} from 'lucide-react'
import {useApp, Save, Meter, PanelTop, duration, Inline} from '../shared'
import {Read,useVoice} from '../Voice'
import {percent, isRight, isAnswered, followUp,reviewIds} from '../engine.mjs'
import {SimulationLink} from './SimulationLink'
import {simulations} from './simulations.mjs'
import {Brief, Evidence, Answers, Explanation, narration} from './Question'
import {NextStep} from '../study/Plan'
import {shortDate} from '../study/planner.mjs'
import {remedy} from '../study/remedies.mjs'
import Debrief from './Debrief.jsx'
import {reviewList} from './debrief.mjs'

function ReviewBody({q,item}) {
  const {bank}=useApp()
  const voice=useVoice()
  return <>
    <div className="cp-meta-row between wrap">
      <strong>{bank.topics[q.th].name}</strong>
      <div className="tools row">
        <Read voice={voice} audio={narration(q,item,true)} label="Listen to explanation"/>
        <Save id={q.id}/>
      </div>
    </div>
    {voice.notice&&<p role="status">{voice.notice}</p>}
    <Brief q={q} compact/>
    <Evidence exhibit={q.exhibit}/>
    <div className="cp-response"><Answers {...{q,item}} show/></div>
    <Explanation {...{q,item}}/>
  </>
}

function ReviewItem({item,q,index,right}) {
  const [open,expand]=useState(false)
  return <details className="panel cp-review-item" name="answer-review" onToggle={e=>expand(e.currentTarget.open)}>
    <summary>
      {right?<CheckCircle2 aria-label="Correct" size={18}/>:<CircleX aria-label="Incorrect" size={18}/>}
      <span>{index+1}. <Inline text={q.q}/></span>
      {item.flagged&&<Flag aria-label="Flagged" size={16}/>}
    </summary>
    {open&&<ReviewBody {...{q,item}}/>}
  </details>
}

export function Result() {
  const {sub,detail,state,bank,start}=useApp()
  const h=state.history.find(x=>String(x.start)===sub)
  const [filter,choose]=useState('all')
  if(!h) return <a className="link" href="#/progress">View recent sessions</a>
  const list=reviewList(bank,h)
  const remaining=list.length-(h.reviewed||0)
  if(detail==='review'&&list.length) return <Debrief session={h} list={list}/>
  const correct=x=>isRight(bank.byId[x.id],x.selected)
  const wrong=h.items.filter(x=>!correct(x))
  const flags=h.items.filter(x=>x.flagged)
  const unsure=h.items.filter(x=>x.unsure)
  const incomplete=h.items.filter(x=>!isAnswered(bank.byId[x.id],x.selected))
  const focus=followUp(bank,state,h)
  const topic=bank.topics[focus.id]
  const sim=simulations.find(s=>s.theme===focus.id)
  const domains=bank.domains.map(d=>{
    const items=h.items.filter(x=>bank.byId[x.id].th.startsWith(d.id+'.'))
    return {...d,count:items.length,correct:items.filter(correct).length}
  }).filter(d=>d.count)
  const score=percent(h.score,h.items.length)
  const mock=h.mode==='mock'
  const practice=wrong.find(item=>bank.byId[item.id].th===focus.id)||unsure[0]||flags[0]
  const repair=practice&&remedy(bank.byId[practice.id])
  const nextId=h.items.length===1&&h.items[0].id
  return <div className="cp-results stack">
    <section className="panel pad stack">
      <h2>{h.title} · {score}% correct</h2>
      <Meter value={score}/>
      {h.pathKey?.startsWith('baseline:')&&<small>This sample helps choose focused practice. It cannot predict your exam score.</small>}
      <p>{h.score} of {h.items.length} correct. {focus.missed?
        'Start with '+topic.name+'. You missed '+focus.missed+' of '+focus.total+' on this topic.':
        practice?'Revisit the decision you marked for review.':'You got them all. Try a new challenge or come back for spaced review.'}</p>
      {repair&&<div className="sp-repair">
        <small>{repair.label} for question {h.items.indexOf(practice)+1}</small>
        <a className="link" href={repair.href}>{repair.title} →</a>
      </div>}
      {mock&&<small>{h.finished-h.start>=4800000?'Time expired. ':'Elapsed time '+duration(Math.floor((h.finished-h.start)/1000))+'. '}
        {incomplete.length>0&&incomplete.length+' incomplete. '}This is a raw practice result. Microsoft uses scaled scores.</small>}
      {unsure.length>0&&<div>{unsure.length} marked unsure, including {unsure.filter(correct).length} correct. {!h.fromNotebook&&<a className="link" href="#/study/review">Open review notebook</a>}</div>}
      {h.pathKey&&!mock&&<NextStep/>}
      {remaining>0&&<div className="cp-debrief between wrap">
        <div><strong>Revisit {remaining} {remaining===1?'decision':'decisions'}</strong>
          <small>Explain your reasoning, then compare with the answer.</small></div>
        <a className={mock?'primary':'secondary'} href={'#/result/'+h.start+'/review'}>
          {h.reviewed?'Resume review':'Start guided review'}</a>
      </div>}
      {list.length>0&&!remaining&&<div className="row"><CheckCircle2 className="green" size={18}/>Guided review complete</div>}
      {h.fromNotebook&&<div className="sp-next between wrap">
        <a href="#/study/review" className="link">Return to review notebook</a>
        {nextId&&reviewIds(bank,state.records).has(nextId)&&<small>Scheduled for {shortDate(state.records[nextId].due)}</small>}
      </div>}
      {domains.length>1&&<div className="cp-scores">{domains.map(d=><div key={d.id}>
        <span>{d.name}</span><Meter value={percent(d.correct,d.count)}/><strong>{d.correct} / {d.count}</strong>
      </div>)}</div>}
      <div className="row">
        {!!wrong.length&&<button className={h.pathKey||mock?'secondary':'primary'} onClick={()=>start({title:'Retry missed questions',mode:'retry',ids:wrong.map(x=>x.id)})}><RotateCcw size={16}/>Retry missed ({wrong.length})</button>}
        {!!focus.ids.length&&<button className="secondary" onClick={()=>start({title:topic.name,mode:'retry',ids:focus.ids})}>
          Try {focus.ids.length} new {focus.missed?'question':'challenge'}{focus.ids.length>1?'s':''}
        </button>}
        {!!wrong.length&&<a className="link" href={'#/study/'+topic.id}>Review lesson</a>}
        <a className="link" href="#/practice">More practice</a>
      </div>
      {sim&&<SimulationLink sim={sim}/>}
      {h.pathKey&&mock&&!remaining&&<NextStep/>}
    </section>
    <PanelTop title="Answer review">
      <select aria-label="Filter answers" value={filter} onChange={event=>choose(event.target.value)}>
        <option value="all">All answers ({h.items.length})</option>
        <option value="missed">Missed ({wrong.length})</option>
        {!!unsure.length&&<option value="unsure">Unsure ({unsure.length})</option>}
        {mock&&<option value="flagged">Flagged ({flags.length})</option>}
        {mock&&incomplete.length>0&&<option value="incomplete">Incomplete ({incomplete.length})</option>}
      </select>
    </PanelTop>
    {filter==='missed'&&!wrong.length&&<p>No missed questions.</p>}
    {filter==='flagged'&&!flags.length&&<p>No flagged questions.</p>}
    {h.items.map((item,i)=>{
      const q=bank.byId[item.id]
      const right=correct(item)
      if((filter==='missed'&&right)||(filter==='unsure'&&!item.unsure)||(filter==='flagged'&&!item.flagged)||(filter==='incomplete'&&!incomplete.includes(item))) return null
      return <ReviewItem key={q.id} {...{q,item,right}} index={i}/>
    })}
  </div>
}
