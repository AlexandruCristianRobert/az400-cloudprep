import React,{useState,useRef,useLayoutEffect} from 'react'
import {ArrowRight,CheckCircle2} from 'lucide-react'
import {Back,Inline,Meter,Save,useApp} from '../shared'
import {percent} from '../engine.mjs'
import {Read,useVoice} from '../Voice'
import {NextStep} from '../study/Plan'
import {remedy} from '../study/remedies.mjs'
import {Note} from '../study/Note'
import {Answers,Brief,Explanation,Stem,narration} from './Question'
import {finishDecision} from './debrief.mjs'

const prompts={
  single:'Which requirement decides between the two most plausible options?',
  multiple:'Which choices are necessary together? Which requirement does each satisfy?',
  sequence:'What must be true before each step can run? Where could the order break?',
  match:'Which clue makes each pairing unique? Try to rule out the nearest alternative.'
}
function Original({q,item}) {
  if(!item.selected.some(Number.isInteger)) return <p>You left this question blank. Decide how you would answer now.</p>
  return <div className="cp-original">
    <strong>{q.kind==='sequence'?'Your order':'Your answer'}</strong>
    <ol>{item.selected.map((n,i)=><li key={i}>
      {q.rows&&<b>{q.rows[i]} · </b>}
      {Number.isInteger(n)?<Inline text={q.o[n]}/>:'Unanswered'}
    </li>)}</ol>
  </div>
}

function Decision({item,session,position,count}) {
  const {bank,update}=useApp()
  const q=bank.byId[item.id]
  const voice=useVoice()
  const [shown,show]=useState(false)
  const [draft,type]=useState('')
  const focus=useRef(null)
  const repair=remedy(q)
  useLayoutEffect(()=>{
    const node=focus.current
    node.focus({preventScroll:true})
    if(shown) node.scrollIntoView({block:'start'})
    else window.scrollTo(0,0)
  },[shown])
  function advance() {
    voice.stop()
    update(prev=>finishDecision(bank,prev,session.start,item.id))
  }
  return <section className="panel cp-paper stack">
    <div className="between wrap">
      <h2 tabIndex={-1} ref={shown?null:focus}>Decision {position+1} of {count}</h2>
      <span className="meta">Question {item.number} · {item.label}</span>
    </div>
    <Meter value={percent(position,count)}/>
    <div className="between wrap">
      <strong>{bank.topics[q.th].name}</strong>
      <div className="row">
        <Read voice={voice} audio={narration(q,item,shown)} label={shown?'Listen to explanation':'Read aloud'}/>
        <Save id={item.id}/>
      </div>
    </div>
    {voice.notice&&<p role="status">{voice.notice}</p>}
    <Brief q={q} compact/>
    <Stem q={q}/>
    {!shown?<div className="cp-reflect stack">
      <Original q={q} item={item}/>
      <details>
        <summary>See all choices</summary>
        <ol type="A">{item.order.map(n=><li key={n}><Inline text={q.o[n]}/></li>)}</ol>
      </details>
      <label>{prompts[q.kind]}
        <textarea maxLength={420} placeholder="Explain aloud or write a rule here…" value={draft} onChange={event=>type(event.target.value)}/>
      </label>
      <small>Your draft is temporary. You can save the rule after comparing answers. This review does not change your score.</small>
      <button className="primary" onClick={()=>{voice.stop();show(true)}}>Compare with explanation <ArrowRight size={17}/></button>
    </div>:<>
      <h3 ref={focus} tabIndex={-1}>Compare your reasoning</h3>
      {draft&&<div className="sp-draft">{draft}</div>}
      <div className="cp-response"><Answers {...{q,item}} show/></div>
      <Explanation {...{q,item}} withNote={false}/>
      <Note id={item.id} draft={draft}/>
      <div className="between wrap">
        <a className="link" href={repair.href}>{repair.label} · {repair.title}</a>
        <button className="primary" onClick={advance}>{position+1===count?'Finish review':'Next decision'} <ArrowRight size={17}/></button>
      </div>
    </>}
  </section>
}

function Done({session,list}) {
  const {state}=useApp()
  const count=list.filter(item=>state.notes?.[item.id]).length
  const heading=useRef(null)
  useLayoutEffect(()=>{window.scrollTo(0,0);heading.current.focus({preventScroll:true})},[])
  return <section className="panel pad stack">
    <h2 tabIndex={-1} ref={heading} className="row"><CheckCircle2 className="green"/>Review complete</h2>
    <p>You compared {list.length} {list.length===1?'decision':'decisions'}. {count?count+' with saved rules. ':''}Your score is unchanged. Check what you remember on another day.</p>
    <a className="link" href="#/study/review">Open review notebook <ArrowRight size={16}/></a>
    {session.pathKey&&<NextStep/>}
  </section>
}

export default function Debrief({session,list}) {
  const index=session.reviewed||0
  return <div className="cp-results stack">
    <Back to={'result/'+session.start}>Session results</Back>
    {list[index]?<Decision key={list[index].id} item={list[index]} session={session} count={list.length} position={index}/>:
      <Done session={session} list={list}/>}
  </div>
}
