import React, {useState} from 'react'
import {ArrowRight, Sparkles,Clock3,Zap,Timer,AudioLines,SquareTerminal,ChevronRight,Check,Pencil,Bookmark,CalendarDays,ArrowUpRight} from 'lucide-react'
import {useApp, go, number, DomainIcon, PanelTop, Meter, Action, Inline, Save, niceDate, guide, Dialog} from './shared'
import {percent,localDay,dueIds} from './engine.mjs'
import {simulations} from './practice/simulations.mjs'
import {SimulationLink,solvedCount} from './practice/SimulationLink'
import {RecallReport} from './study/Review'
import Transfer from './study/transfer'
import {useDay,Launch} from './study/Plan'
import {minutes,shortDate} from './study/planner.mjs'

export const quick = {title:'Quick quiz',mode:'quiz',count:5}
export const mock = {title:'Mock exam',mode:'mock'}
export function DailyGoal() {
  const {state,update} = useApp()
  const [edit,show] = useState(false)
  const today = localDay()
  const n = state.days[today]||0
  const days = Array.from({length:7},(_,i)=>localDay(new Date(),i-(new Date().getDay()+6)%7))
  const progress = Math.min(100,percent(n,state.goal))
  return <section className="panel pad goal">
    <PanelTop title="Daily goal"><button className="icon" title="Edit daily goal" onClick={()=>show(true)}><Pencil size={16}/></button></PanelTop>
    <div className="goalBody">
      <div className="ring" style={{'--progress':progress+'%'}}><span>{progress}%</span></div>
      <div><strong>{n} <span>/ {state.goal}</span></strong><small>Questions today</small></div>
    </div>
    <div className="week">{days.map((day,i)=><div className={(day===today?'today ':'')+(state.days[day]?'studied':'')} key={day} title={niceDate(day)+' · '+(state.days[day]||0)+' questions'}><small>{'MTWTFSS'[i]}</small><span>{state.days[day]?<Check size={15}/>:Number(day.slice(-2))}</span></div>)}</div>
    {edit && <Dialog title="Daily practice goal" close={()=>show(false)}><form onSubmit={e=>{e.preventDefault();update({goal:Number(e.target.goal.value)});show(false)}}>
      <label>Questions per day<input name="goal" type="number" min="1" max="200" required defaultValue={state.goal}/></label>
      <div className="buttons"><button className="primary">Save goal</button></div></form></Dialog>}
  </section>
}

function Domains() {
  const {stats} = useApp()
  return <section className="panel pad domains">
    <PanelTop title="Exam domains" to="study" label="Study path"/>
    {stats.map(d=><a className="domain" key={d.id} href={'#/study/'+d.id} title={d.seen+' of '+d.total+' questions practiced'}>
      <DomainIcon id={d.id}/><strong>{d.name}</strong><span className="weight">{d.weight}</span>
      <Meter value={d.seen/d.total*100}/><small>{d.seen&&!d.coverage?'<1':d.coverage}%</small><ChevronRight size={17}/>
    </a>)}
  </section>
}

export function Dashboard() {
  const {state,stats,start,labs,schedule,bank} = useApp()
  const plan=useDay()
  const day=schedule.today
  const {active,records} = state
  const due = dueIds(bank,records).length
  const priority = d => d.w/(1+d.right/10) + (d.seen?15*(1-d.accuracy/100):0)
  const focus = [...stats].sort((a,b)=>priority(b)-priority(a))[0]
  const count = due?Math.min(due,10):10
  const title = active?.title || (due ? 'Review your questions' : focus.name)
  const launch = () => start(due ? {title,mode:'due',count} : {title,filter:focus.id,mode:'quiz',count})
  return <div className="dashboard">
    <section className="hero">
      <div className="heroContent">
        <span className="badge"><CalendarDays size={16}/>{shortDate(day.date)}{schedule.days.length>1&&' · Day '+(day.index+1)+' of '+schedule.days.length}</span>
        <h2>{active?.title||day.title}</h2>
        <p>{active?'Resume on question '+(active.index+1)+' of '+active.items.length+'.':day.goal}</p>
        <div className="buttons"><Launch next={plan.next} home/>
          <span className="meta"><Clock3 size={16}/>{active?(active.mode==='mock'?'Timed':'Self-paced'):minutes(plan.elapsed)+' · '+plan.finished+'/'+plan.tasks.length+' done'}</span>
        </div>
      </div>
      <img className="heroArt" alt="" src="./cloud.webp" fetchPriority="high"/>
    </section>
    {!active&&plan.next&&<div className="sp-home-focus between wrap">
      <a className="link" href="#/study"><span>Up next</span> {plan.next.title} · {minutes(plan.next.time)} <ArrowRight size={16}/></a>
      <a className="link" href="#/study/workshop">YAML workshop <ChevronRight size={15}/></a>
    </div>}
    <section className="quickSection">
      <h2>Quick start</h2>
      <div className="actions">
        <Action title="Quick quiz" icon={Zap} color="blue" subtitle="5 mixed questions" onClick={()=>start(quick)}/>
        <Action title="Mock exam" icon={Timer} color="purple" subtitle="40 questions · 80 min" onClick={()=>start(mock)}/>
        <Action title="Voice coach" icon={AudioLines} color="teal" subtitle="Practice out loud" onClick={()=>go('voice')}/>
        <Action title="Hands-on labs" icon={SquareTerminal} color="orange" subtitle={labs.length+' interactive labs'} onClick={()=>go('labs')}/>
      </div>
    </section>
    <div className="two"><Domains/><DailyGoal/></div>
    {!active&&<section className="panel sp-next between wrap">
      <div><small>{count} {count===1?'question':'questions'} · {due?'Due for review':'Focused quiz'}</small><strong>{title}</strong></div>
      <button className="secondary" onClick={launch}>Start practice <ArrowRight size={16}/></button>
    </section>}
  </div>
}

export function Progress() {
  const {state,bank,labs,stats} = useApp()
  const n = Object.keys(state.records).length
  const hits = stats.reduce((s,d)=>s+d.right,0)
  const count = labs.reduce((s,l)=>s+l.done,0)
  const solved=simulations.reduce((sum,sim)=>sum+solvedCount(state,sim),0)
  const tasks=simulations.reduce((sum,sim)=>sum+sim.levels.length,0)
  return <div className="stack">
    <div className="actions metrics">{[[number(n)+' / '+number(bank.questions.length),'Unique questions'],[n?percent(hits,n)+'%':'—','Latest answers correct'],[state.learned.length+' / '+bank.themes.length,'Lessons marked read'],[number(count)+' / '+number(labs.reduce((s,l)=>s+l.exercises,0)),'Exercises solved']].map(([value,label])=><div key={label} className="panel pad"><small>{label}</small><h2>{value}</h2></div>)}</div>
    <RecallReport/>
    <div className="two"><section className="panel pad">
      <PanelTop title="Practice by domain"/>
      {stats.map(d=><a key={d.id} className="line" href={'#/practice/'+d.id}><DomainIcon id={d.id}/><span>{d.name}<small>{d.seen} / {d.total} practiced · {d.seen?d.accuracy+'% correct':'No answers yet'}</small></span><ChevronRight/></a>)}
      <small>Accuracy uses your latest attempt at each question. It doesn’t predict an official exam score.</small>
    </section><DailyGoal/></div>
    <section className="panel pad">
      <PanelTop title={'Simulations · '+solved+' / '+tasks+' solved'} to="practice/simulations" label="Browse"/>
      <div className="cp-progress-list">{simulations.map(sim=><SimulationLink key={sim.id} sim={sim}/>)}</div>
    </section>
    <section className="panel pad"><PanelTop title="Recent sessions" to="practice" label="Practice"/>
      {state.history.length?state.history.map(h=><a key={h.start} className="line" href={'#/result/'+h.start}><span>{h.title}<small>{new Date(h.finished).toLocaleString()}</small></span><strong>{h.score} / {h.items.length}</strong><ChevronRight/></a>):<p>Complete a quiz or mock exam to see the questions and explanations here.</p>}
    </section>
  </div>
}

export function Bookmarks() {
  const {state,bank,start} = useApp()
  const questions = state.saved.map(id=>bank.byId[id]).filter(Boolean)
  if(!questions.length) return <div className="panel pad empty"><Bookmark/><h2>Save questions as you study</h2><p>Use the bookmark icon during practice to build your own review set.</p><a className="primary" href="#/practice">Browse practice</a></div>
  return <div className="panel pad"><PanelTop title={questions.length+' saved'}><button className="primary" onClick={()=>start({mode:'saved',title:'Bookmarks',count:questions.length})}>Practice saved</button></PanelTop>
    {questions.map(q=><div className="line" key={q.id}><span><small>{bank.topics[q.th].name}</small><Inline text={q.q}/></span><Save id={q.id}/></div>)}
  </div>
}

export function SettingsPage() {
  const {state,update,modal} = useApp()
  const [saved,setSaved] = useState(false)
  return <div className="stack narrow">
    <form className="panel pad stack" onChange={()=>setSaved(false)} onSubmit={e=>{e.preventDefault();const form = new FormData(e.target);update({name:form.get('name').trim(),goal:Number(form.get('goal')),rate:Number(form.get('rate'))});setSaved(true)}}>
      <h2>Study preferences</h2>
      <label>Display name<input name="name" defaultValue={state.name} maxLength="36" placeholder="Optional"/></label>
      <label>Daily question goal<input name="goal" type="number" min={1} max={200} required defaultValue={state.goal}/></label>
      <label>Narration speed<select name="rate" defaultValue={state.rate}>{[0.75,1,1.25,1.5].map(n=><option key={n} value={n}>{n}×</option>)}</select></label>
      <small>Heart narrates the videos, lessons, coach and quizzes. Quiz read-aloud downloads about 105 MB on first use and caches the voice on this device when possible.</small>
      <button className="link" type="button" onClick={()=>modal('date')}><CalendarDays size={18}/>{state.exam?niceDate(state.exam):'Set exam date'}</button>
      <div className="row"><button className="primary">Save changes</button>{saved&&<span role="status">Saved</span>}</div>
    </form>
      <Transfer/>
      <section className="panel pad"><h2>About your data</h2><p>Your answers and progress are saved in this browser. Clearing site data removes them. Keep any progress files you export private. Microphone access is optional. Your browser may use an online service to recognize speech. CloudPrep doesn’t save audio or transcripts of your answers.</p>
      <a className="link" target="_blank" rel="noreferrer" href={guide}>Microsoft exam guide <ArrowUpRight size={16}/></a>
    </section>
  </div>
}
