import React, {useEffect, useRef, useState} from 'react'
import {ArrowRight, ArrowLeft, Check, Clock3, Flag} from 'lucide-react'
import {go,useApp,Save,Meter,duration} from '../shared'
import {complete,grade,percent,isAnswered,positional,spokenChoices} from '../engine.mjs'
import {Read,useVoice,Dictate} from '../Voice'
import {Answers,Brief,Explanation,instruction,Stem,narration} from './Question'

function Review({s,move,finish}) {
  const {bank}=useApp()
  const [filter,choose]=useState('all')
  const answered=x=>isAnswered(bank.byId[x.id],x.selected)
  const pending=s.items.filter(x=>!answered(x)).length
  const flags=s.items.filter(x=>x.flagged).length
  return <section className="panel pad stack cp-exam-review">
    <h2>Review before submitting</h2>
    <p>{s.items.length-pending} of {s.items.length} answered. Incomplete answers count as incorrect. Select a number to revisit it.</p>
    <div className="row">{[['all','All questions'],['flag','Flagged ('+flags+')'],['open','Incomplete ('+pending+')']].map(([value,label])=>
      <button key={value} className={value===filter?'primary':'secondary'} aria-pressed={value===filter} onClick={()=>choose(value)}>{label}</button>)}</div>
    <div className="navigator">{s.items.map((x,i)=>{
      if((filter==='open'&&answered(x))||(filter==='flag'&&!x.flagged)) return null
      return <button key={x.id} onClick={()=>move(i)} className={answered(x)?'answered':''}
        aria-label={'Question '+(i+1)+(answered(x)?', answered':', incomplete')+(x.flagged?', flagged':'')}>
        {i+1}{x.flagged&&<Flag size={14}/>}
      </button>
    })}</div>
    {filter==='flag'&&!flags?<p>No flagged questions.</p>:filter==='open'&&!pending?<p>All questions answered.</p>:
      <div className="row"><Check size={18}/> Shaded questions are fully answered. <Flag size={16}/> Flagged</div>}
    <div className="between wrap">
      <button className="link" onClick={()=>move(s.index)}><ArrowLeft size={16}/>Back to question {s.index+1}</button>
      <button className="primary" onClick={finish}>Submit exam</button>
    </div>
  </section>
}

export function Session() {
  const {bank,state,update}=useApp()
  const s=state.active
  const voice=useVoice()
  const [now,tick]=useState(Date.now)
  const [heard,setHeard]=useState('')
  const top=useRef(null)
  const response=useRef(null)
  const remaining=s?.deadline?Math.max(0,Math.ceil((s.deadline-now)/1000)):null
  const timed=remaining!==null
  const item=s?.items[s.index]

  useEffect(()=>{
    if(!timed) return
    const refresh=()=>tick(Date.now())
    const id=setInterval(refresh,500)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',refresh)}
  },[timed])
  useEffect(()=>{if(remaining===0) finish()},[remaining])
  useEffect(()=>{
    if(!s) return
    window.scrollTo(0,0)
    top.current?.focus({preventScroll:true})
  },[s?.index,s?.review,s?.start])
  useEffect(()=>{
    if(item?.checked&&response.current) {
      const feedback=response.current.querySelector('.feedback')
      feedback?.focus({preventScroll:true})
      response.current.scrollIntoView({block:response.current.offsetHeight>innerHeight?'start':'nearest'})
    }
  },[item?.checked,item?.id])
  if(!s) return <div className="panel pad stack">
    <h2>No session is running</h2>
    {state.history[0]&&<a className="link" href={'#/result/'+state.history[0].start}>View latest results <ArrowRight size={16}/></a>}
    <a className="link" href="#/practice">Choose a practice set</a>
  </div>

  const q=bank.byId[item.id]
  const end=s.index===s.items.length-1
  const filled=s.items.filter(x=>timed?isAnswered(bank.byId[x.id],x.selected):x.checked).length
  const withItem=changes=>s.items.map((v,i)=>i===s.index?{...v,...changes}:v)
  function save(changes) {
    if(timed&&Date.now()>=s.deadline) return finish()
    update({active:{...s,...changes}})
  }
  function select(selected) {
    if(item.checked) return
    if(voice.listening) voice.stop()
    setHeard('')
    save({items:withItem({selected})})
  }
  function check() {
    if(timed||item.checked||!isAnswered(q,item.selected)) return
    voice.stop()
    setHeard('')
    const active={...s,items:withItem({checked:true})}
    update({...grade(state,[item],bank),active})
  }
  function move(index) {
    voice.stop()
    setHeard('')
    if(index<s.items.length) save({index,review:false})
    else if(timed) save({review:true})
    else finish()
  }
  function finish() {
    voice.stop()
    update(prev=>prev.active?.start===s.start?complete(prev,prev.active,bank,Math.min(s.deadline??Infinity,Date.now())):prev)
    go('result/'+s.start)
  }
  const audio=narration(q,item,item.checked)
  function receive(transcript) {
    const choices=spokenChoices(transcript,item.order.length,positional(q))
    const valid=choices.length===q.a.length
    setHeard('Heard “'+transcript+'”. '+(valid?'Check the highlighted choices.':'Please say '+q.a.length+' option '+(q.a.length===1?'letter.':'letters.')))
    // Keep later edits to bookmarks, flags and navigation when a transcript arrives.
    if(valid) update(prev=>{
      const active=prev.active
      if(active?.start!==s.start||active.index!==s.index||active.items[s.index].checked||
        (active.deadline&&Date.now()>=active.deadline)) return {}
      const selected=choices.map(i=>item.order[i])
      return {active:{...active,items:active.items.map((row,i)=>i===active.index?{...row,selected}:row)}}
    })
  }
  return <div className="cp-session stack">
    <div className="between wrap cp-run-heading">
      <h2 ref={top} tabIndex={-1}>{s.review?'Mock exam':s.study?'Case study':s.title}</h2>
      <div className="row">
        {timed&&<strong className={'row cp-timer'+(remaining<300?' urgent':'')} role="timer"><Clock3 size={17}/>{duration(remaining)}</strong>}
        <a className="link" href={s.fromNotebook?'#/study/review':s.pathKey?'#/study':'#/practice'}>Save & exit</a>
      </div>
    </div>
    {s.review?<Review {...{s,move,finish}}/>:<>
      <Meter value={percent(filled,s.items.length)}/>
      <section key={q.id} className="panel cp-paper">
        <div className="between cp-meta-row">
          <div className="row"><strong>Question {s.index+1} of {s.items.length}</strong>
            {!timed&&q.level==='challenge'&&<small>Challenge</small>}</div>
          <div className="row">
            {timed&&<button className={'icon '+(item.flagged?'on':'')} aria-pressed={item.flagged} title="Flag for review"
              onClick={()=>save({items:withItem({flagged:!item.flagged})})}><Flag fill={item.flagged?'currentColor':'none'}/></button>}
            <Save id={q.id}/>
          </div>
        </div>
        <Brief q={q} compact={s.study&&s.index>0}/>
        <div className={'cp-work'+(q.exhibit||q.study?' illustrated':'')}>
          <Stem q={q}/>
          <div className="cp-response">
            <div className="tools between wrap">
              <small>{item.checked?'Answer review':instruction(q)}</small>
              <div className="row">
                <Read voice={voice} audio={audio} label={item.checked?'Listen to explanation':'Read aloud'}/>
                {!item.checked&&<Dictate voice={voice} receive={receive} label="Say letters"/>}
              </div>
            </div>
            {(voice.notice||heard||voice.listening)&&<p role="status">{voice.notice|| (voice.listening?
              (positional(q)?'Say all the letters in your chosen order.':'Say the letters in English, for example “B” or “A and C”.'):heard)}</p>}
            <Answers {...{q,item}} show={item.checked} set={select}/>
          </div>
        </div>
        <div ref={response}>
          {item.checked&&<Explanation {...{q,item}}/>}
          <div className="between wrap questionFoot">
            {timed?<div className="row">
              <button className="link" disabled={!s.index} onClick={()=>move(s.index-1)}><ArrowLeft size={16}/>Previous</button>
              <button className="link" onClick={()=>move(s.items.length)}>Review</button>
            </div>:item.checked?<small>{item.unsure?'Marked unsure · Saved for review':bank.topics[q.th].name}</small>:
              <button className="cp-guess" aria-pressed={!!item.unsure}
                onClick={()=>save({items:withItem({unsure:!item.unsure})})}>
                <span>{item.unsure&&<Check size={14}/>}</span>I’m unsure
              </button>}
            {item.checked||timed?<button className="primary" onClick={()=>move(s.index+1)}>
              {end?(timed?'Review exam':'See results'):'Next question'}<ArrowRight size={17}/>
            </button>:<button className="primary" disabled={!isAnswered(q,item.selected)} onClick={check}>Check answer</button>}
          </div>
        </div>
      </section>
    </>}
  </div>
}
