import React,{useEffect,useState} from 'react'
import {ArrowRight,ArrowLeft,Check,X,Timer,Clock3,Flag,RotateCcw,BookOpen,Zap,Bookmark,History} from 'lucide-react'
import {go,useApp,Inline,Save,PanelTop,Filter,Meter,Action,duration,number} from './shared'
import {complete,grade,localDay,percent,isRight,spokenChoices} from './engine.mjs'
import {Read,useVoice,Dictate} from './Voice'
import {quick,mock} from './Dashboard'

export function Practice() {
  const {bank,state,start,sub} = useApp()
  const [filter,change] = useState(bank.topics[sub]||bank.domains.some(d=>d.id===sub)?sub:'')
  const [count,set] = useState(10)
  const [topic,choose] = useState('')
  const theme = bank.topics[filter]
  const name = theme?.topics[topic] || theme?.name || bank.domains.find(d=>d.id===filter)?.name || 'Mixed practice'
  const pool = bank.questions.filter(q=>(!filter||q.th===filter||q.th.startsWith(filter+'.'))&&(!topic||q.t===topic))
  const actual = Math.min(count,pool.length)
  const missed = Object.values(state.records).filter(r=>!r.right).length
  const due = Object.values(state.records).filter(r=>r.due<=localDay()).length
  return <div className="stack">
    {state.active&&<a href="#/session" className="panel pad between"><strong>Resume {state.active.title}</strong><ArrowRight/></a>}
    <div className="two">
      <section className="panel pad stack">
        <h2>Custom practice</h2>
        <label>Domain or topic<Filter topics value={filter} change={id=>{change(id);choose('')}}/></label>
        {theme && <label>Focus area<select value={topic} onChange={e=>choose(e.target.value)}>
          <option value="">All areas</option>
          {Object.entries(theme.topics).filter(([id])=>bank.questions.some(q=>q.th===theme.id&&q.t===id)).map(([id,title])=><option key={id} value={id}>{title}</option>)}
        </select></label>}
        <div><strong>Questions</strong><div className="segmented">{[...new Set([5,10,20,40,100].map(n=>Math.min(n,pool.length)))].map(n=><button key={n} aria-pressed={actual===n} onClick={()=>set(n)}>{n}</button>)}</div></div>
        <small>{number(pool.length)} available · Immediate feedback with explanations</small>
        <button className="primary" onClick={()=>start({title:name,mode:'quiz',filter,topic,count:actual})}>Start practice <ArrowRight size={17}/></button>
      </section>
      <section className="panel pad stack">
        <span className="tile purple"><Timer/></span><h2>Mock exam</h2>
        <strong>40 questions · 80 minutes</strong>
        <p>All five domains, weighted to the exam guide. Flag questions, then review answers before submitting. Explanations appear at the end.</p>
        <small>The clock keeps running if you leave. This is a practice format.</small>
        <button className="secondary" onClick={()=>start(mock)}>Start mock exam <ArrowRight size={17}/></button>
      </section>
    </div>
    <h2>Review sets</h2>
    <div className="actions">
      <Action color="blue" icon={Zap} title="Quick quiz" subtitle="5 mixed questions" onClick={()=>start(quick)}/>
      {[[History,'Due today',due,'due','teal'],[RotateCcw,'Missed',missed,'missed','orange'],[Bookmark,'Bookmarks',state.saved.length,'saved','purple']].map(([Icon,title,n,mode,color])=><Action key={mode} color={color} icon={Icon} title={title} subtitle={n?(n>20?'20 of ':'')+n+(n===1?' question':' questions'):'No questions yet'} disabled={!n} onClick={()=>start({title,count:20,mode})}/>)}
    </div>
    <small>Incorrect answers are due right away. Correct answers return after 1, 3, 7, 14 and then 30 days of successful recall.</small>
  </div>
}
const letter = i=>String.fromCharCode(65+i)
function Stem({q}) {
  return <><h3 className="stem"><Inline text={q.q}/></h3>{q.code && <pre>{q.code}</pre>}</>
}
function Explanation({q,item}) {
  const right = isRight(q,item.selected)
  return <div className={'feedback '+(right?'correct':'wrong')} role="status">
    <strong>{right?'Correct':item.selected.length?'Not quite':'Unanswered'}</strong>
    <p><Inline text={q.e}/></p>
    <a className="link" href={'#/study/'+q.th}><BookOpen size={16}/>Study this topic</a>
  </div>
}
function Options({item,q,show,select}) {
  return <div className="options">{item.order.map((n,i)=>{
    const selected = item.selected.includes(n)
    const result = show?(q.a.includes(n)?' good':selected?' bad':''):selected?' picked':''
    return <button key={n} aria-pressed={selected} disabled={show} className={'option'+result} onClick={()=>select(n)}>
      <span className="letter">{letter(i)}</span><span><Inline text={q.o[n]}/></span>
      {selected && <small>{show?'Your answer':'Selected'}</small>}
      {show && q.a.includes(n) && <Check aria-label="Correct answer" size={18}/>}
      {show && selected && !q.a.includes(n) && <X aria-label="Incorrect answer" size={18}/>}
    </button>
  })}</div>
}

export function Session() {
  const {bank,state,update} = useApp()
  const s = state.active
  const voice = useVoice()
  const [now,tick] = useState(Date.now)
  const [heard,setHeard] = useState('')
  const remaining = s?.deadline ? Math.max(0,Math.ceil((s.deadline-now)/1000)) : null
  const timed = remaining!==null
  useEffect(()=>{
    if(!timed) return
    const id = setInterval(()=>tick(Date.now()),500)
    return ()=>clearInterval(id)
  },[timed])
  useEffect(()=>{ if(remaining===0) finish() },[remaining])
  if(!s) return <Practice/>
  const item = s.items[s.index]
  const q = bank.byId[item.id]
  const multi = q.a.length>1
  const end = s.index===s.items.length-1
  const answered = s.items.filter(x=>x.selected.length===bank.byId[x.id].a.length).length
  function save(changes) {update({active:{...s,...changes}})}
  function withItem(changes) {return s.items.map((v,i)=>i===s.index?{...v,...changes}:v)}
  function change(changes) {save({items:withItem(changes)})}
  function select(n) {
    if(item.checked) return
    setHeard('')
    const selected = item.selected.includes(n)?item.selected.filter(i=>i!==n):multi?[...item.selected,n]:[n]
    change({selected})
  }
  function check() {
    voice.stop();setHeard('')
    const active = {...s,items:withItem({checked:true})}
    update({...grade(state,[item],bank),active})
  }
  function move(index) {
    voice.stop();setHeard('');window.scrollTo(0,0)
    if(index>=s.items.length) {
      if(timed) save({review:true})
      else finish()
    } else save({index,review:false})
  }
  function finish() {
    voice.stop()
    update(prev=>prev.active?complete(prev,prev.active,bank):prev)
    go('result/'+s.start)
  }
  const text = item.checked ? (isRight(q,item.selected)?'Correct. ':'Incorrect. ')+q.e : q.q+' '+(q.code?'See the code on screen. ':'')+'Choose '+q.a.length+'. '+item.order.map((n,i)=>letter(i)+'. '+q.o[n]+'.').join(' ')
  function receive(transcript) {
    const choices = spokenChoices(transcript,item.order.length)
    const valid = choices.length===q.a.length
    setHeard('Heard “'+transcript+'”. '+(valid?'Check the highlighted choices.':'Please say '+q.a.length+' option '+(multi?'letters':'letter')+'.'))
    if(valid) change({selected:choices.map(i=>item.order[i])})
  }
  return <div className="quiz stack">
    <div className="between wrap"><h2>{s.title}</h2><div className="row">
      {timed && <strong className="row"><Clock3 size={17}/>{duration(remaining)}</strong>}
      <a className="link" href="#/">Save & exit</a>
    </div></div>
    {s.review ? <section className="panel pad stack">
      <h2>Review before submitting</h2>
      <p>{answered} of {s.items.length} answered · {s.items.filter(x=>x.flagged).length} flagged. Select a number to revisit it. Incomplete answers count as incorrect.</p>
      <div className="navigator">{s.items.map((x,i)=><button key={x.id} onClick={()=>move(i)} className={x.selected.length===bank.byId[x.id].a.length?'answered':''}>{i+1}{x.flagged && <Flag size={14}/>}</button>)}</div>
      <div className="row"><Check size={18}/> Shaded questions are fully answered. <Flag size={16}/> Flagged</div>
      <div><button className="primary" onClick={finish}>Submit exam</button></div>
    </section>:<>
      <Meter value={percent(s.index+(item.checked?1:0),s.items.length)}/>
      <section className="panel pad question">
        <div className="between"><strong>Question {s.index+1} of {s.items.length}</strong><div className="row">
          {timed && <button className={'icon '+(item.flagged?'on':'')} aria-pressed={item.flagged} title="Flag for review" onClick={()=>change({flagged:!item.flagged})}><Flag fill={item.flagged?'currentColor':'none'}/></button>}
          <Save id={q.id}/></div></div>
        <Stem q={q}/>
        <div className="between wrap tools"><small>Choose {q.a.length} {multi?'answers':'answer'}</small><div className="row"><Read voice={voice} text={text} label={item.checked?'Listen to explanation':'Read aloud'}/>{!item.checked && <Dictate voice={voice} receive={receive} label="Say letters"/>}</div></div>
        {(voice.notice||heard||voice.listening)&&<p role="status">{voice.notice|| (voice.listening?'Say the letters in English, for example “B” or “A and C”.':heard)}</p>}
        <Options q={q} item={item} show={item.checked} select={select}/>
        {item.checked && <Explanation q={q} item={item}/>}
        <div className="between wrap questionFoot">
          {timed?<div className="row"><button className="link" disabled={!s.index} onClick={()=>move(s.index-1)}><ArrowLeft size={16}/>Previous</button><button className="link" onClick={()=>move(s.items.length)}>Review</button></div>:<small>{bank.topics[q.th].topics[q.t]}</small>}
          {item.checked||timed?<button className="primary" onClick={()=>move(s.index+1)}>{end?(timed?'Review exam':'See results'):'Next question'}<ArrowRight size={17}/></button>:<button className="primary" disabled={item.selected.length!==q.a.length} onClick={check}>Check answer</button>}
        </div>
      </section>
    </>}
  </div>
}

export function Result() {
  const {sub,state,bank} = useApp()
  const h = state.history.find(x=>String(x.start)===sub)
  const [misses,filter] = useState(false)
  if(!h) return <a className="link" href="#/progress">View recent sessions</a>
  const wrong = h.items.filter(x=>!isRight(bank.byId[x.id],x.selected))
  const topic = wrong.length?bank.topics[bank.byId[wrong[0].id].th]:null
  return <div className="quiz stack">
    <section className="panel pad stack">
      <h2>{h.title} · {percent(h.score,h.items.length)}% correct</h2>
      <Meter value={percent(h.score,h.items.length)}/>
      <p>{h.score} of {h.items.length} correct. {topic?'Start your review with '+topic.name+'.':'You got them all. Try a different topic or come back for spaced review.'}</p>
      {h.mode==='mock'&&<small>{h.finished-h.start>=4800000?'Time expired. ':''}This is your raw practice result. Microsoft uses scaled scores.</small>}
      <div className="row">{topic&&<a className="primary" href={'#/study/'+topic.id}>Review lesson</a>}<a className="secondary" href="#/practice">More practice</a></div>
    </section>
    <PanelTop title="Answer review"><button className="link" onClick={()=>filter(!misses)}>{misses?'View all':'Missed only ('+wrong.length+')'}</button></PanelTop>
    {misses&&!wrong.length&&<p>No missed questions.</p>}
    {h.items.map((item,i)=>{
      const q = bank.byId[item.id]
      const right = isRight(q,item.selected)
      if(misses&&right) return null
      return <details className="panel pad" key={q.id}>
        <summary>{i+1}. {right?'Correct':'Incorrect'} · {bank.topics[q.th].name}</summary>
        <div className="between"><StemTitle q={q}/><Save id={q.id}/></div>
        <Options item={item} q={q} show/>
        <Explanation item={item} q={q}/>
      </details>
    })}
  </div>
}
function StemTitle({q}) {return <div className="flexible"><Stem q={q}/></div>}
