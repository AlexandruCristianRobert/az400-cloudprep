import React,{lazy,Suspense,useState} from 'react'
import {ArrowRight,CheckCircle2,ChevronRight,Clock3,FileCode2,SlidersHorizontal} from 'lucide-react'
import {useApp,DomainIcon,Filter,niceDate} from '../shared'
import {Schedule,Today} from './Plan'
import {Notebook} from './Review'
import {workshops} from './workshop/catalog.mjs'
import {evidence,minutes} from './planner.mjs'
import {findTopics} from './search.mjs'
import {writing} from './course.mjs'
import './study.css'

const Lesson=lazy(()=>import('./Lesson'))
const Workshop=lazy(()=>import('./workshop/index'))
const ConditionLab=lazy(()=>import('./conditions'))
const tabs=[['','Today'],['schedule','Schedule'],['lessons','Lessons'],['workshop','YAML workshop'],['review','Review']]

function Lessons() {
  const {bank,sub,state,stats}=useApp()
  const [filter,choose]=useState(stats.some(d=>d.id===sub)?sub:'')
  const [query,search]=useState('')
  const status=evidence(bank,state)
  const list=findTopics(bank,query).filter(t=>!filter||t.domain===filter)
  return <section className="panel sp-list">
    <div className="between wrap">
      <h2>{state.learned.length} of {bank.themes.length} marked read</h2>
      <Filter value={filter} change={choose}/>
    </div>
    <p>Mark reading complete in the lesson notes. Solved cases and independent checks are tracked separately.</p>
    <input type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Find a lesson by name, topic or number" aria-label="Filter lessons"/>
    {stats.filter(d=>list.some(t=>t.domain===d.id)).map(d=><div className="sp-domain" key={d.id}>
      <div className="row domainTitle"><DomainIcon id={d.id}/><h3>{d.name}</h3><small>{d.weight} of exam</small></div>
      {list.filter(t=>t.domain===d.id).map(t=>{
        const row=status[t.id]
        return <a className="line sp-topic" key={t.id} href={'#/study/'+t.id}>
          <span className="seq">{t.id}</span>
          <span>{t.name}<small>{bank.lessons[t.id].title}</small>
            <small>{[row.read&&'Read',row.incident?.solved?'Case solved':row.incident?'Case started':'',
              row.check&&'Check '+row.check.score+'/'+row.check.count,row.retained>0&&row.retained+' recalled later'].filter(Boolean).join(' · ')}</small>
          </span>{row.ready&&<CheckCircle2 size={18} className="green" aria-label="Assignment complete"/>}<ChevronRight size={18}/>
        </a>
      })}
      <a className="link" href={'#/practice/'+d.id}>Practice this domain <ArrowRight size={15}/></a>
    </div>)}
    {!list.length&&<p>No match. Try “YAML” or select a different domain.</p>}
  </section>
}

function Workshops() {
  const {state}=useApp()
  const all=[...workshops.map(w=>w.id),...Object.values(writing).map(([id])=>'write-'+id)]
  const done=all.filter(id=>state.workshops?.[id]?.solved).length
  return <section className="panel sp-list">
    <div className="between wrap"><h2>YAML and deployment workshops</h2><small>{done} of {all.length} solved</small></div>
    <p>Predict a run, change the highlighted YAML and test the result against multiple inputs. These are local simulations. No cloud account is required.</p>
    <h3>Guided experiments</h3>
    {workshops.map(w=><a key={w.id} className="line sp-lab-link" href={'#/study/workshop/'+w.id}>
      {state.workshops?.[w.id]?.solved?<CheckCircle2 className="green" aria-label="Solved"/>:<FileCode2 size={22}/>}
      <span>{w.title}<small>{w.description}</small></span><small>{w.minutes} min</small><ChevronRight size={16}/>
    </a>)}
    <h3>Write your own conditions</h3>
    <p>Type an Azure Pipelines job condition. Test it against different branches, triggers and job results, then inspect the first mismatch.</p>
    {Object.values(writing).map(([id,title,description])=><a key={id} className="line sp-lab-link" href={'#/study/write/'+id}>
      {state.workshops?.['write-'+id]?.solved?<CheckCircle2 className="green" aria-label="Solved"/>:<FileCode2 size={22}/>}
      <span>{title}<small>{description}</small></span><small>10 min</small><ChevronRight size={16}/>
    </a>)}
  </section>
}

export function Study() {
  const {sub,detail,bank,modal,state,schedule}=useApp()
  const topic=bank.topics[sub]
  if(topic||sub==='write'||sub==='workshop'&&detail) return <Suspense fallback={<p role="status">Opening study materials…</p>}>
    {topic?<Lesson topic={topic}/>:sub==='write'?<ConditionLab id={detail}/>:<Workshop id={detail}/>}
  </Suspense>
  const day=sub==='day'?schedule.days.find(d=>d.date===detail)||schedule.today:schedule.today
  const active=bank.domains.some(d=>d.id===sub)?'lessons':sub==='day'?'schedule':sub
  return <div className="sp-study stack">
    <div className="sp-bar">
      <div className="sp-tabs" aria-label="Study sections">
        {tabs.map(([path,label])=><a href={'#/study'+(path?'/'+path:'')} key={path} aria-current={path===active?'page':undefined}>{label}</a>)}
      </div>
      <button className="sp-plan-link" onClick={()=>modal('date')} title="Edit study plan" aria-label="Edit study plan">
        <Clock3 size={16}/>{minutes(state.plan.minutes)}/day · {state.exam?niceDate(state.exam):'No deadline'}<SlidersHorizontal size={15}/>
      </button>
    </div>
    {active==='lessons'?<Lessons/>:sub==='workshop'?<Workshops/>:sub==='review'?<Notebook/>:
     sub==='schedule'?<Schedule/>:<Today day={day}/>}
  </div>
}
