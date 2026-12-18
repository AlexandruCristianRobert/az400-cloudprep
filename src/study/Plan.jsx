import React,{useState,useRef} from 'react'
import {ArrowRight,ArrowUpRight,CalendarDays,Check,ChevronRight,CircleCheck,Clock3,FileCode2,FlaskConical,Headphones,Lightbulb,MessageSquareText,Play,RotateCcw,SlidersHorizontal,Timer,GitBranch,ShieldQuestion,X} from 'lucide-react'
import {useApp,Dialog,go,niceDate,Meter} from '../shared'
import {percent,localDay,reviewIds} from '../engine.mjs'
import {simulations} from '../practice/simulations.mjs'
import {workshops} from './workshop/catalog.mjs'
import {agenda,budgets,dayDiff,lastDate,minutes,shortDate,priorities,queue} from './planner.mjs'
import {openers} from './openers.mjs'
import {variations} from './variations.mjs'
import {handoffs,ms} from './course.mjs'

export function PlanEditor({close}) {
  const {state,update}=useApp()
  const [date,setDate]=useState(state.exam)
  const [time,setTime]=useState(state.plan.minutes)
  const [focus,setFocus]=useState(state.plan.focus)
  const left=date?dayDiff(date,localDay()):null
  function save(exam) {
    const since=state.exam===exam?state.plan.since:localDay()
    const assignments=state.exam===exam&&focus===state.plan.focus?state.assignments:{}
    update({exam,plan:{since,minutes:time,focus},assignments})
    close()
  }
  return <Dialog title="Your study plan" close={close}>
    <form className="stack" onSubmit={e=>{e.preventDefault();save(date)}}>
      <label>Target exam date<input type="date" min={localDay()} max={lastDate} value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>Time available each day<select value={time} onChange={e=>setTime(+e.target.value)}>
        {budgets.map(n=><option key={n} value={n}>{minutes(n)}</option>)}
      </select></label>
      <label>Study order<select value={focus} onChange={e=>setFocus(e.target.value)}>
        <option value="pipelines">Pipelines, YAML and deployments first</option>
        <option value="balanced">Alternate exam domains</option>
      </select></label>
      <p role="status">{left>0?left+' study '+(left===1?'day':'days')+' before '+niceDate(date)+'.':left===0?'Your exam is today.':date?'Choose a future date.':'Follow a repeating 13-day plan without a deadline.'} Changing the date rebuilds the calendar from today and keeps your work.</p>
      <small>Dates are local to this device. Set your appointment separately. Microsoft lists February 1, 2027 as the retirement date.</small>
      <div className="row"><button className="primary">Save plan</button>
        {state.exam&&<button className="link" type="button" onClick={()=>save('')}>Remove date</button>}</div>
    </form>
  </Dialog>
}

export function useDay(day) {
  const app=useApp()
  return agenda({...app,workshops,simulations},app.schedule,day)
}

export function TaskLink({task,children,className,...props}) {
  const {state,start}=useApp()
  const log=state.studyLog?.[task.key]
  if(task.session&&task.done&&log&&state.history.some(h=>h.start===log.start)) {
    return <a className={className} href={'#/result/'+log.start} {...props}>{children}</a>
  }
  if(task.preview) return <div className={className}>{children}</div>
  if(task.session) return <button className={className} {...props} onClick={()=>{
    if(state.active?.pathKey===task.key) go('session')
    else start(task.session)
  }}>{children}</button>
  return <a className={className} {...props} href={task.href} target={task.kind==='outside'?'_blank':undefined}
    rel={task.kind==='outside'?'noreferrer':undefined}>{children}</a>
}

const launchLabels={lesson:'Open lesson',practice:'Start practice',mock:'Start timed mock',case:'Open case',workshop:'Open workshop',
  reflect:'Review mock',lab:'Open lab',sim:'Start simulation',outside:'Open Microsoft'}
export function Launch({next,home=false}) {
  const {state}=useApp()
  const active=state.active
  if(active) return <a href="#/session" className="primary">Resume session <ArrowRight size={17}/></a>
  if(!next) return <a className="primary" href="#/study/schedule">View schedule <ArrowRight size={17}/></a>
  if(home) return <a className="primary" href="#/study">Open today’s plan <ArrowRight size={17}/></a>
  return <TaskLink className="primary" task={next}>
    {next.key.startsWith('baseline:')?'Start diagnostic':launchLabels[next.kind]}
    {next.kind==='outside'?<ArrowUpRight size={17}/>:<ArrowRight size={17}/>}
  </TaskLink>
}

export function NextStep({className=''}) {
  const {next,blocks}=useDay()
  const {state}=useApp()
  const block=blocks.findIndex(b=>b.tasks[0]===next)
  return <div className={'sp-next between wrap '+className}>
    <div><small>{state.active?'In progress':block>0?'Take a 5 min break before block '+(block+1):next?'Next in your plan':'Today’s plan is complete'}</small>
      <strong>{state.active?.title||next?.title||'Review your schedule'}</strong></div>
    <Launch next={next}/>
  </div>
}

function Prediction({day}) {
  const {state,update}=useApp()
  const [changed,vary]=useState(false)
  const [fixed,fix]=useState(false)
  const content=useRef(null)
  const first=openers[day.id]
  if(!first) return null
  const card=changed?{...first,...variations[day.id],fix:null}:first
  const answer=state.warmups?.[day.date]
  const key=changed?'variation':'choice'
  const choice=answer?.unit===day.id?answer[key]:undefined
  const shown=!!card.options[choice]
  const announce=()=>requestAnimationFrame(()=>content.current?.focus({preventScroll:true}))
  function respond(choice) {
    fix(false)
    const saved=answer?.unit===day.id?answer:{unit:day.id}
    update(prev=>({warmups:{...prev.warmups,[day.date]:{...saved,[key]:choice}}}))
    announce()
  }
  const last=fixed?card.corrected:card.result
  const stopped=['Stop','Skipped','Waiting','Rejected','Block','Error'].includes(last)
  return <section className="sp-predict" aria-label="Daily prediction">
    <div className="between"><span className="row"><GitBranch size={16}/>{card.caption}</span>
      {shown&&<button className="icon" title="Try prediction again" onClick={()=>respond(undefined)}><RotateCcw size={15}/></button>}
    </div>
    <ol className="sp-flow">{card.nodes.map((label,i)=><li className={i===card.warn?'sp-failed':i===2&&!shown?'sp-pending':i===2&&stopped?'sp-halted':card.metrics?'sp-metric':''} key={label}>
      <span>{i===card.warn?<X aria-label="Failed" size={16}/>:i===2&&!shown?'?':i===2&&stopped?'Ⅱ':i===2?<ArrowRight size={15}/>:card.metrics?i+1:<Check size={16}/>}</span>{i===2&&shown?label+' · '+last:label}
    </li>)}</ol>
    <pre>{fixed?card.fix:card.rule}</pre>
    {shown?<div role="status" tabIndex={-1} ref={content}>{fixed?<p><b>Deploy is skipped.</b> The branch matches, but the failed tests make succeeded() false. Both checks must pass before this release can run.</p>:
      <p><b>{choice===card.right?'Correct. ':'You chose “'+card.options[choice]+'”. '}{card.options[card.right]}. </b>{card.why}</p>}
      {card.fix&&<button className="link" onClick={()=>fix(!fixed)}>{fixed?'Show original':'Apply the fix'} <ArrowRight size={15}/></button>}
    </div>:<><h3 tabIndex={-1} ref={content}>{card.prompt}</h3>
      <div className="row">{card.options.map((s,i)=><button className="sp-answer" key={s} onClick={()=>respond(i)}>{s}</button>)}</div></>}
    {(shown||changed)&&<button className="link sp-variation" onClick={()=>{fix(false);vary(!changed);announce()}}>
      {changed?'Return to first run':'Try a variation'} <ArrowRight size={15}/></button>}
  </section>
}

const icons={practice:ShieldQuestion,lesson:Lightbulb,lab:FlaskConical,mock:Timer,workshop:FileCode2,sim:Play,case:MessageSquareText,reflect:Headphones,outside:ArrowUpRight}
const kinds={practice:'Practice',lesson:'Lesson',lab:'Lab',mock:'Mock',workshop:'Workshop',sim:'Simulation',case:'Case',reflect:'Review',outside:'Microsoft'}
function Task({task,current}) {
  const {state,update}=useApp()
  const Icon=icons[task.kind]
  const logged=state.studyLog?.[task.key]
  const external=['outside','reflect'].includes(task.kind)
  const result=logged&&state.history.find(r=>r.start===logged.start)
  function mark() {
    update(s=>({studyLog:{...s.studyLog,[task.key]:task.done?undefined:{day:localDay()}}}))
  }
  return <li className={(current?'sp-current ':'')+(task.done?'sp-done':'')} data-activity={task.key}>
    <TaskLink className="sp-task" task={task}>
      <span className="sp-stop">{task.done?<Check size={18} aria-label="Done"/>:<Icon size={18}/>}</span>
      <span>
        <small>{kinds[task.kind]}{task.topic&&' · '+task.topic}{current&&' · Up next'}</small>
        <strong>{task.title}</strong>
        <span className="sp-detail">{task.description}</span>
        {task.check&&<span className="sp-detail">{task.check.score<task.check.count?'Needs review':'Check complete'} · {task.check.score}/{task.check.count} correct</span>}
      </span>
      <small>{task.time} min</small>
      {!task.preview&&(task.kind==='outside'?<ArrowUpRight size={16}/>:<ChevronRight size={16}/>)}
    </TaskLink>
    {external&&<button className="link sp-ack" onClick={mark}>{task.done?'Undo completion':'Mark as done'}</button>}
    {result&&<a className="link sp-ack" href={'#/result/'+result.start}>Review {result.score} / {result.items.length} <ArrowRight size={14}/></a>}
  </li>
}

function DayBudget({day}) {
  const {state,update,schedule}=useApp()
  const [editing,edit]=useState(false)
  const date=day.date
  if(date<schedule.today.date||['exam','final'].includes(day.id)) return null
  const value=state.dailyMinutes?.[date]
  function change(time) {
    update(prev=>({dailyMinutes:{...prev.dailyMinutes,[date]:time||undefined}}))
  }
  return <div className="sp-day-time">
    <button className="link" aria-expanded={editing} onClick={()=>edit(!editing)}>
      <Clock3 size={15}/>{value?minutes(value)+' available this day':'Adjust this day'}
    </button>
    {editing&&<div className="sp-day-options">
      <label>Time on {shortDate(date)}
        <select value={value||''} onChange={event=>change(+event.target.value)}>
          <option value="">Usual time · {minutes(state.plan.minutes)}</option>
          {budgets.filter(n=>n!==state.plan.minutes).map(n=><option value={n} key={n}>{minutes(n)}</option>)}
          {value===state.plan.minutes&&<option value={value}>{minutes(value)}</option>}
        </select>
      </label>
      <small role="status">Only this date changes. Extra work moves to the optional list. Your answers stay saved.</small>
    </div>}
  </div>
}

export function Tasks({plan,day}) {
  const {blocks,next}=plan
  return <section className="sp-tasks panel">
    <div className="between wrap"><h2>Study sequence</h2><DayBudget key={day.date} day={day}/></div>
    <small className="sp-count" role="status">{plan.finished} of {plan.tasks.length} assignments done · {minutes(plan.elapsed)} planned</small>
    <Meter value={percent(plan.finished,plan.tasks.length)}/>
    {blocks.length<2?<ol className="sp-sequence">{plan.tasks.map(t=><Task task={t} current={next===t} key={t.key}/>)}</ol>:<>
      <p className="sp-rest">Take 5 minutes between blocks. Breaks are included in the estimate.</p>
      {blocks.map((b,i)=>{
        const selected=b.tasks.includes(next)
        const finished=b.finished===b.tasks.length
        const first=b.tasks[0]
        return <details key={first.key} open={selected} className={'sp-block'+(selected?' sp-live':'')}>
          <summary>
            <span>{finished&&<Check size={16}/>}Block {i+1} · {minutes(b.time)}{finished?' · Done':''}</span>
            <small>{first.title}{b.tasks.length>1?' + '+(b.tasks.length-1)+' more':''}</small>
          </summary>
          <ol className="sp-sequence">{b.tasks.map(t=><Task task={t} current={next===t} key={t.key}/>)}</ol>
        </details>
      })}
    </>}
    {plan.optional.length>0&&<details><summary>More if you have time ({plan.optional.length})</summary>
      <ol className="sp-sequence">{plan.optional.map(t=><Task task={t} key={t.key}/>)}</ol>
    </details>}
  </section>
}

function Coach() {
  const {state,bank,schedule,start}=useApp()
  const stats=priorities(bank,state)
  const due=queue(bank,state,schedule.today.date)
  const seen=stats.filter(t=>t.seen)
  const weak=seen.filter(t=>t.wrong||t.repaired||t.unsure).slice(0,3)
  const next=[...reviewIds(bank,state.records)].map(id=>state.records[id].due).filter(d=>d>schedule.today.date).sort()[0]
  return <section className="sp-coach">
    <h3>{weak.length?'Where to focus':'Review from memory'}</h3>
    {!seen.length?<p>Start with the diagnostic. Your answers decide which topics return for review.</p>:<>
      {weak.map(t=><a href={'#/study/'+t.id} key={t.id} className="line"><span>{handoffs[t.id]}<small>{t.wrong?t.wrong+' to correct':t.unsure?t.unsure+' marked unsure':t.repaired+' corrected, awaiting recall'}</small></span><ChevronRight size={16}/></a>)}
      {!!due.length?<button className="link" onClick={()=>start({title:'Review your questions',mode:'retry',ids:due.slice(0,10)})}>Review {Math.min(due.length,10)} of {due.length} due <ArrowRight size={15}/></button>:<p>{next?'Next recall on '+shortDate(next)+'.':'No questions due.'}</p>}
      <a className="link" href="#/study/review">Open review notebook <ChevronRight size={15}/></a>
    </>}
    <hr/>
    <h3>Lesson progress</h3>
    <a className="line" href="#/study/lessons"><span>{state.learned.length} of {bank.themes.length} marked read<small>Reading progress you record in the notes</small></span><ChevronRight size={16}/></a>
    <a className="line" href="#/progress"><span>{stats.filter(t=>t.ready).length} of {bank.themes.length} cases and checks done<small>{stats.reduce((n,t)=>n+t.retained,0)} questions recalled on a later day</small></span><ChevronRight size={16}/></a>
    <hr/>
    <h3>Exam preparation</h3>
    <p>Microsoft assigns 50–55% to build and release pipelines. Use the workshop to try changes before taking a timed mock.</p>
    <a className="link" href="#/study/workshop">YAML workshop <ArrowRight size={16}/></a>
    <a className="link" target="_blank" rel="noreferrer" href={ms.assessment}>Microsoft assessment <ArrowUpRight size={16}/></a>
    <details className="sp-method"><summary>How your plan works</summary>
      <p>Start by predicting an outcome. Compare your reasoning with a worked example, then try a changed problem without help.</p>
      <p>The diagnostic is a small sample. Mistakes and unsure answers influence your next focused set. Try explaining each one before opening the answer.</p>
      <p>Review selects a sample of familiar skills and keeps every mistake or guess until you recall it later. A correct answer on a due day can move the next check further out.</p>
      <p>One unfinished topic can carry forward. Extra tasks stay optional. Shorter days may leave topics to finish separately.</p>
      <a className="link" href="https://ies.ed.gov/ncee/wwc/PracticeGuide/1" target="_blank" rel="noreferrer">Research on study strategies <ArrowUpRight size={15}/></a>
    </details>
  </section>
}

export function Today({day}) {
  const {state,schedule,modal}=useApp()
  const plan=useDay(day)
  const here=day.date===schedule.today.date
  const next=plan.next
  const active=state.active
  const count=schedule.days.length
  const desc=active?'Question '+(active.index+1)+' of '+active.items.length:next?next.time+' min':null
  return <div className="stack">
    {!here&&<div className="between wrap"><p>Viewing {shortDate(day.date)}. You can study ahead or go back to earlier work.</p><a href="#/study" className="link">Return to today</a></div>}
    <section className={'sp-feature'+(openers[day.id]?'':' sp-simple')}>
      <div className="sp-lead">
        <div className="sp-datestamp"><CalendarDays size={16}/>{shortDate(day.date)}{count>1&&'  ·  Day '+(day.index+1)+' of '+count}</div>
        <h2>{day.title}</h2><p>{day.goal}</p>
        <div className="sp-launch">
          <small>{active?'Resume your session':next?'Up next':'All planned activities complete'}</small>
          {(active||next)&&<strong>{active?.title||next.title}</strong>}
          <div className="row"><Launch next={next}/>{desc&&<span className="meta"><Clock3 size={15}/>{desc}</span>}</div>
        </div>
        {(schedule.status==='exam'||schedule.status==='past')&&<button className="link" onClick={()=>modal('date')}>Change date</button>}
      </div>
      <Prediction key={day.date} day={day}/>
    </section>
    <div className="sp-agenda"><Tasks plan={plan} day={day}/><Coach/></div>
  </div>
}

export function Schedule() {
  const {schedule,state,modal}=useApp()
  const app=useApp()
  return <section className="panel sp-list">
    <div className="between wrap">
      <div><h2>{schedule.status==='active'?'Your plan to '+niceDate(state.exam):schedule.status==='open'?'Your 13-day rotation':'Your schedule'}</h2>
      <p>Usually {minutes(state.plan.minutes)} per day. {state.plan.focus==='pipelines'?'Pipelines first.':'Alternating domains.'} Estimates include breaks. Open a day to adjust its time.</p></div>
      <button className="secondary" onClick={()=>modal('date')}><SlidersHorizontal size={16}/>Edit plan</button>
    </div>
    <ol className="sp-calendar">{schedule.days.map(day=>{
      const a=agenda({...app,workshops,simulations},schedule,day)
      const now=day.date===schedule.today.date
      return <li key={day.date}><a aria-current={now?'date':undefined} href={now?'#/study':'#/study/day/'+day.date}>
        <span>{shortDate(day.date)}{now&&<small>Today</small>}</span>
        <span className="sp-stop">{a.finished===a.tasks.length?<CircleCheck size={18}/>:day.index+1}</span>
        <span><strong>{day.title}</strong><small>{day.topics.length?day.topics.map(t=>handoffs[t]).join(' · '):day.goal}</small></span>
        <small>{minutes(a.elapsed)}{a.finished>0&&' · '+a.finished+'/'+a.tasks.length+' done'}</small><ChevronRight size={17}/>
      </a></li>
    })}</ol>
    {schedule.status==='active'&&<div className="sp-target between wrap"><strong>{shortDate(state.exam)} · Exam day</strong>
      <a className="link" href={ms.exam} target="_blank" rel="noreferrer">Check scheduling <ArrowUpRight size={16}/></a></div>}
  </section>
}
