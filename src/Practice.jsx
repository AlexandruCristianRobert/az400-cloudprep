import React, {useEffect, useState} from 'react'
import {ArrowRight, ArrowUpRight, Bookmark, ChevronLeft, ChevronRight, CircleCheck, Clock3, Grid2x2, History, Minimize2, RotateCcw, Timer, Zap} from 'lucide-react'
import {useApp, Filter, Action, Meter, go} from './shared'
import {choicePool, dueIds, percent} from './engine.mjs'
import {quick, mock} from './Dashboard'
import {simulations} from './practice/simulations.mjs'
import {Simulator} from './practice/Simulator'
import {solvedCount} from './practice/SimulationLink'
import './practice/practice.css'

export {Session} from './practice/Session'
export {Result} from './practice/Result'

const pageSize = () => window.innerWidth<=650?1:window.innerWidth<920?2:3

function CaseGallery() {
  const {bank, state, start, sub}=useApp()
  const interactive=sub==='simulations'
  const [size,resize]=useState(pageSize)
  const [index,show]=useState(0)
  const [all,expand]=useState(false)
  const studies=interactive?simulations:bank.studies
  const page=Math.floor(index/size)
  const pages=Math.ceil(studies.length/size)
  const visible=all?studies:studies.slice(page*size,(page+1)*size)
  useEffect(()=>{
    const update=()=>resize(pageSize())
    window.addEventListener('resize',update)
    return ()=>window.removeEventListener('resize',update)
  },[])
  return <section className="cp-gallery" aria-label="Practice collection">
    <div className="between wrap">
      <div className="cp-modes">
        <a href="#/practice" aria-current={!interactive?'page':undefined}>Case studies</a>
        <a href="#/practice/simulations" aria-current={interactive?'page':undefined}>Simulations</a>
      </div>
      {pages>1&&<div className="cp-paging">
        <button className="link" aria-label={all?'Show fewer':'View all '+studies.length} aria-expanded={all} onClick={()=>expand(!all)}>
          {all?<Minimize2 size={17}/>:<Grid2x2 size={17}/>}<span>{all?'Show fewer':'View all '+studies.length}</span>
        </button>
        {!all&&<>
          <button className="icon" aria-label={interactive?'Previous simulations':'Previous cases'} onClick={()=>show(((page-1+pages)%pages)*size)}><ChevronLeft/></button>
          <button className="icon" aria-label={interactive?'Next simulations':'Next cases'} onClick={()=>show(((page+1)%pages)*size)}><ChevronRight/></button>
        </>}
      </div>}
    </div>
    <div className="cp-studies" aria-live="polite">
      {visible.map(study=>{
        if(interactive) {
          const done=solvedCount(state,study)
          return <a className="cp-cover panel" key={study.id} href={'#/practice/'+study.id}>
            <img width="1024" height="576" src={'./practice/'+study.id+'.webp'} alt=""/>
            <span className="cp-caption">
              <span className="cp-subject">{study.focus}</span>
              <strong>{study.title}</strong>
              <span className="cp-meta"><CircleCheck size={15}/>{done} / {study.levels.length} challenges solved</span>
              <span className="cp-open"><ArrowUpRight size={19}/></span>
            </span>
          </a>
        }
        const score=study.ids.filter(id=>state.records[id]?.right).length
        const seen=study.ids.some(id=>state.records[id])
        const resume=state.active?.study===study.id
        return <button className="cp-cover panel" key={study.id}
          onClick={()=>resume?go('session'):start({title:study.title,mode:'case',study:study.id})}>
          <img width="1024" height="576" src={'./practice/'+study.id+'.webp'} alt=""/>
          <span className="cp-caption">
            <span className="cp-subject">{study.focus}</span>
            <strong>{study.title}</strong>
            <span className="cp-meta">
              {resume?'Resume at '+(state.active.index+1)+' of '+study.ids.length:
                seen?<><CircleCheck size={15}/>{score} of {study.ids.length} correct</>:
                <><Clock3 size={15}/>12 min<span aria-hidden="true">·</span>{study.ids.length} decisions</>}
            </span>
            <span className="cp-open"><ArrowUpRight size={19}/></span>
          </span>
        </button>
      })}
    </div>
  </section>
}

const formats=[['','All formats'],['single','Single choice'],['multiple','Multiple choice'],['sequence','Put in order'],['match','Matching']]
function Builder({initial}) {
  const {bank,state,start}=useApp()
  const [filter,change]=useState(initial)
  const [topic,choose]=useState('')
  const [kind,format]=useState('')
  const [level,setLevel]=useState('')
  const [count,set]=useState(10)
  const [unseen,fresh]=useState(false)
  const theme=bank.topics[filter]
  const title=topic||theme?.name||bank.domains.find(d=>d.id===filter)?.name||'Mixed practice'
  const config={title:level==='challenge'?title+' · Challenge':title,mode:'quiz',filter,topic,kind,unseen,level}
  const pool=choicePool(bank,state,config)
  const actual=Math.min(count,pool.length)
  const sizes=[...new Set([5,10,20,40,100].map(n=>Math.min(n,pool.length)))]
  return <section className="cp-builder panel">
    <div className="between wrap">
      <h2>Custom practice</h2>
      <label className="cp-difficulty">Difficulty<select value={level} onChange={event=>{
        setLevel(event.target.value)
        choose('')
        format('')
      }}>
        <option value="">All levels</option>
        <option value="core">Core</option>
        <option value="challenge">Challenge</option>
      </select></label>
    </div>
    <div className="cp-fields">
      <label>Domain or topic<Filter topics value={filter} change={id=>{change(id);choose('');format('')}}/></label>
      <label>Question format<select value={kind} onChange={event=>format(event.target.value)}>
        {formats.map(([value,name])=><option key={value} value={value}
          disabled={!choicePool(bank,state,{...config,kind:value,unseen:false}).length}>{name}</option>)}
      </select></label>
      {theme&&<label className="cp-wide">Focus area<select value={topic} onChange={e=>{choose(e.target.value);format('')}}>
        <option value="">All areas</option>
        {Object.keys(theme.topics).map(area=><option key={area} disabled={!choicePool(bank,state,{filter,level,topic:area}).length}>{area}</option>)}
      </select></label>}
    </div>
    <div className="cp-count between wrap">
      <div role="group" aria-label="Question count"><span>Questions</span>
        {actual>0&&sizes.map(n=><button key={n} aria-label={n+' questions'} aria-pressed={actual===n} onClick={()=>set(n)}>{n}</button>)}
      </div>
      <label><input type="checkbox" checked={unseen} onChange={e=>fresh(e.target.checked)}/>Unseen only</label>
    </div>
    <div className="between wrap">
      <button className="primary" disabled={!actual} onClick={()=>start({...config,count:actual})}>Start practice <ArrowRight size={17}/></button>
      <small aria-live="polite">{!actual?'No new questions here. Change filters or clear Unseen only.':
        pool.length+' available · Instant feedback'}</small>
    </div>
  </section>
}

function Exam() {
  const {start}=useApp()
  return <section className="panel cp-exam">
    <div className="row"><span className="tile purple"><Timer size={22}/></span><h2>Mock exam</h2></div>
    <strong>40 questions in 80 minutes</strong>
    <p>Cover all five domains. Flag questions to revisit before submitting. Explanations appear at the end.</p>
    <small>The timer continues if you leave.</small>
    <button className="secondary" onClick={()=>start(mock)}>Start mock exam <ArrowRight size={17}/></button>
  </section>
}

function ReviewSets() {
  const {state,start,bank}=useApp()
  const records=Object.values(state.records)
  const missed=records.filter(r=>!r.right).length
  const due=dueIds(bank,state.records).length
  return <section className="cp-sets">
    <h2>Quick start & review</h2>
    <div className="actions">
      <Action color="blue" icon={Zap} title="Quick quiz" subtitle="5 mixed questions" onClick={()=>start(quick)}/>
      {[[History,'Due today',due,'due','teal'],[RotateCcw,'Missed',missed,'missed','orange'],[Bookmark,'Bookmarks',state.saved.length,'saved','purple']].map(([Icon,title,n,mode,color])=>
        <Action key={mode} color={color} icon={Icon} title={title} subtitle={n?(n>20?'20 of ':'')+n+(n===1?' question':' questions'):'No questions yet'} disabled={!n} onClick={()=>start({title,count:20,mode})}/>)}
    </div>
    <small>Review keeps a sample from each skill, plus every mistake and unsure answer. Misses return immediately. Successful reviews use gaps of 1, 3, 7, 14 and 30 days.</small>
  </section>
}

export function Practice() {
  const {bank,state,sub}=useApp()
  const initial=Object.hasOwn(bank.topics,sub)||bank.domains.some(d=>d.id===sub)?sub:''
  const sim=simulations.find(sim=>sim.id===sub)
  if(sim) return <Simulator sim={sim}/>
  const s=state.active
  const setup=<div className="cp-setup"><Builder initial={initial}/><Exam/></div>
  return <div className="cp-home">
    {s&&<a href="#/session" className="cp-resume panel">
      <div><strong>Resume {s.title}</strong><small>Question {s.index+1} of {s.items.length}{s.deadline?' · Timer running':''}</small></div>
      <Meter value={percent(s.index,s.items.length)}/><ArrowRight size={19}/>
    </a>}
    {initial&&setup}
    <CaseGallery/>
    {!initial&&setup}
    <ReviewSets/>
  </div>
}
