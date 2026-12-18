import React, {useEffect, useState, useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,BookOpen,ClipboardList,SquareTerminal,Headphones,AudioLines,ChartNoAxesColumn,Bookmark,Settings,Flame,Search,Menu,CalendarDays,ArrowUpRight,ChevronRight,GraduationCap,X} from 'lucide-react'
import {Context,useApp,go,guide,niceDate,Dialog,DomainIcon,labKey} from './shared'
import {localDay,makeSession,summarize,streak,restorePractice,complete} from './engine.mjs'
import {Dashboard, Progress, Bookmarks, SettingsPage} from './Dashboard'
import {Study, Labs, Media} from './Library'
import {Practice, Session, Result} from './Practice'
import {Voice} from './Voice'
import './style.css'
import './views.css'

const pages = [
  ['', 'Dashboard', LayoutDashboard,Dashboard],
  ['study','Study path',BookOpen,Study],
  ['practice','Practice',ClipboardList,Practice],
  ['labs','Hands-on labs',SquareTerminal,Labs],
  ['media','Media library',Headphones,Media],
  ['voice','Voice coach',AudioLines,Voice],
  ['progress','My progress',ChartNoAxesColumn,Progress],
  ['bookmarks','Bookmarks',Bookmark,Bookmarks],
  ['settings','Settings',Settings,SettingsPage],
  ['session','Practice',ClipboardList,Session],
  ['result','Session results',ClipboardList,Result]
]
const key = 'cloudprep.az400.v2'
const initial = {records:{}, days:{}, saved:[], learned:[], history:[], goal:20, exam:'', active:null, rate:1, oral:{}, name:''}
function read(k, fallback) {
  try {return JSON.parse(localStorage.getItem(k)) ?? fallback} catch {return fallback}
}

function Sidebar({current,show,close}) {
  const {state,modal} = useApp()
  const days = Math.round((Date.parse(state.exam)-Date.parse(localDay()))/86400000)
  const link = ([path,label,Icon]) => <a key={path} href={'#/'+path} onClick={close} aria-current={current===path?'page':undefined}><Icon/>{label}</a>
  return <>
    {show && <div className="shade" onClick={close}/>}
    <aside className={show?'open':''}>
      <div className="brandRow"><a className="brand" href="#/" onClick={close}><img width="39" src="./mark.svg" alt=""/>CloudPrep</a><button className="mobile icon" title="Close navigation" onClick={close}><X/></button></div>
      <button className="course" onClick={()=>modal('exam')}>
        <svg width="30" height="30" viewBox="0 0 32 30" aria-hidden="true"><path fill="#1076c8" d="M10 1h10L11 29H0Z"/><path fill="#20aeed" d="M11 1h11l10 28H21Z"/><path fill="#1153a3" d="M8 16h17l5 13h-9Z"/></svg>
        <span><strong>AZ-400</strong><small>DevOps Engineer</small></span><ChevronRight size={16}/>
      </button>
      <nav>{pages.slice(0,6).map(link)}<hr/>{pages.slice(6,8).map(link)}</nav>
      <div className="sideFoot">
        <button className="countdown" onClick={()=>modal('date')}><span><CalendarDays size={18}/>{state.exam?'Exam date':'Plan your exam'}</span>
          {state.exam?<><strong>{days>0?days+' days left':days===0?'Exam day':'Date passed'}</strong><small>{niceDate(state.exam)}</small></>:<span className="link">Set exam date <ChevronRight size={15}/></span>}
        </button>
        <nav>{link(pages[8])}</nav>
      </div>
    </aside>
  </>
}

function Overlay({kind,close}) {
  const {state,update,bank,modal} = useApp()
  const [query,setQuery] = useState('')
  const [date,setDate] = useState(state.exam)
  if (kind==='date') return <Dialog title="Your exam date" close={close}>
    <p>Microsoft lists February 1, 2027 as the retirement date for AZ-400. Plan to sit the exam before then.</p>
    <form onSubmit={e=>{e.preventDefault();update({exam:date});close()}}>
      <label>Target date<input type="date" min={localDay()} max="2027-01-31" required value={date} onChange={e=>setDate(e.target.value)}/></label>
      <div className="buttons"><button className="primary">Save date</button>{state.exam && <button type="button" className="secondary" onClick={()=>{update({exam:''});close()}}>Remove date</button>}</div>
    </form>
  </Dialog>
  if (kind==='exam') return <Dialog title="AZ-400 exam guide" close={close}>
    <h3>Designing and Implementing Microsoft DevOps Solutions</h3>
    <p>CloudPrep is an independent study tool based on the July 27, 2026 skills outline. The practice questions are unofficial. Microsoft has announced retirement on February 1, 2027.</p>
    <div className="stack">{[[guide,'Microsoft study guide'],['https://aka.ms/AZ400-LearnPA','Microsoft practice assessment'],['https://learn.microsoft.com/en-us/credentials/certifications/exams/az-400/','Exam details and scheduling']].map(([href,name])=><a key={name} className="link" href={href} target="_blank" rel="noreferrer">{name}<ArrowUpRight size={16}/></a>)}</div>
    <div className="buttons"><button className="primary" onClick={()=>modal('date')}>Set exam date</button></div>
  </Dialog>
  const results = bank.themes.filter(t=>[t.name,...Object.values(t.topics),bank.lessons[t.id]?.title,bank.domains[t.domain-1].name].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <Dialog title="Search study topics" close={close}>
    <input type="search" autoFocus aria-label="Search topics" placeholder="Try YAML, Git or testing" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="scroll">{results.map(t=><a className="line" key={t.id} onClick={close} href={'#/study/'+t.id}><DomainIcon id={t.domain}/><span>{t.name}<small>{t.id} · Lesson, lab and quiz</small></span><ChevronRight/></a>)}
      {!results.length && <p>No topics found. Try a different keyword.</p>}</div>
  </Dialog>
}

function App({bank}) {
  const [state,setState] = useState(()=>restorePractice(bank,{...initial,...(read(key,null)??read('cloudprep.az400.v1',{}))}))
  const [path,setPath] = useState(location.hash)
  const [open,menu] = useState(false)
  const [overlay,modal] = useState('')
  const [confirm,ask] = useState(null)
  const [issue,warn] = useState(false)
  const [tick,refresh] = useState(Date.now())
  const update = patch => setState(prev=>({...prev,...(typeof patch==='function'?patch(prev):patch)}))
  useEffect(()=>{
    try {localStorage.setItem(key,JSON.stringify(state))} catch {warn(true)}
  },[state])
  useEffect(()=>{
    function navigate() {
      menu(false);modal('');ask(null);setPath(location.hash);window.scrollTo(0,0)
    }
    function shortcuts(e) {
      if(e.key==='Escape') menu(false)
      if(e.key==='/' && !/input|textarea|select/i.test(e.target.tagName) && !document.querySelector('dialog')) {
        e.preventDefault();modal('search')
      }
    }
    const bump = ()=>refresh(Date.now())
    const timer = setInterval(bump,60000)
    window.addEventListener('hashchange',navigate)
    window.addEventListener('keydown',shortcuts)
    window.addEventListener('storage',bump)
    return ()=>{clearInterval(timer);window.removeEventListener('hashchange',navigate);window.removeEventListener('keydown',shortcuts);window.removeEventListener('storage',bump)}
  },[])
  const [route,sub=''] = path.replace(/^#\/?/,'').split('/')
  const [current,label,,Page] = pages.find(([p])=>p===route)||pages[0]
  useEffect(()=>{document.title=label+' · AZ-400 CloudPrep'},[label])
  // Keep the mock deadline active even when the learner uses Save & exit.
  // The session page handles its own countdown and navigation to results.
  const deadline=state.active?.deadline
  useEffect(()=>{
    if(!deadline||current==='session') return
    const expire=()=>{
      if(Date.now()<deadline) return
      setState(prev=>prev.active?.deadline===deadline?
        {...complete(prev,prev.active,bank,deadline),expiredResult:prev.active.start}:prev)
      ask(null)
    }
    const timer=setTimeout(expire,Math.max(0,deadline-Date.now()))
    document.addEventListener('visibilitychange',expire)
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',expire)}
  },[deadline,current,bank])
  const expired=state.history.find(h=>h.start===state.expiredResult)
  useEffect(()=>{
    if(expired&&current==='result'&&sub===String(expired.start)) update({expiredResult:null})
  },[expired,current,sub])
  const stats = useMemo(()=>summarize(bank,state.records),[bank,state.records])
  const labs = useMemo(()=>bank.labs.map(l=>({...l,done:read(labKey(l.slug),[]).length||0})),[bank,path,tick])
  const dayCount = streak(state.days)
  function start(config,replace=false) {
    if(state.active && !replace) {ask(config);return}
    const active = makeSession(bank,state,config)
    if(active) {
      ask(null);update({active});go('session')
    }
  }
  return <Context.Provider value={{bank,state,stats,labs,update,modal,start,sub}}>
    <Sidebar current={['session','result'].includes(current)?'practice':current} show={open} close={()=>menu(false)}/>
    <div className="workspace">
      <header>
        <button className="mobile icon" title="Open navigation" onClick={()=>menu(true)}><Menu/></button>
        <h1>{label}</h1>
        <button className="search" title="Search topics" onClick={()=>modal('search')}><Search size={18}/><span>Search topics...</span><kbd>/</kbd></button>
        <a href="#/progress" className="streak" aria-label={dayCount+' day streak'} title="Days with questions answered"><Flame size={21}/><span>{dayCount} day streak</span></a>
        <a className="avatar" href="#/settings" title="Profile settings">{state.name ? state.name.split(' ').filter(Boolean).map(s=>s[0]).slice(0,2).join('').toUpperCase() : <GraduationCap size={23}/>}</a>
      </header>
      {issue && <p role="alert">Browser storage is unavailable or full. Changes may be lost when you reload.</p>}
      {expired&&current!=='session'&&current!=='result'&&
        <div className="cp-expired between panel" role="status">
          <a className="link" href={'#/result/'+expired.start}>Time expired. Review your mock exam <ChevronRight size={17}/></a>
          <button className="icon" aria-label="Dismiss mock result" onClick={()=>update({expiredResult:null})}><X size={16}/></button>
        </div>}
      <Page key={path}/>
    </div>
    {overlay && <Overlay key={overlay} kind={overlay} close={()=>modal('')}/>}
    {confirm && state.active && <Dialog title="A session is in progress" close={()=>ask(null)}>
      <p>Resume {state.active.title} or replace it with {confirm.title}. Previously checked answers will still count toward your progress. Unsubmitted answers will be lost.</p>
      <div className="buttons"><button className="primary" onClick={()=>{ask(null);go('session')}}>Resume session</button><button className="secondary" onClick={()=>start(confirm,true)}>Start new session</button></div>
    </Dialog>}
  </Context.Provider>
}

async function load(path) {
  const result = await fetch('./'+path)
  if (!result.ok) throw new Error('Cannot load '+path)
  return result.json()
}
const root = createRoot(document.querySelector('#root'))
Promise.all([load('data/bank.json'),load('data/lessons.json'),load('media/clips.json')]).then(([bank,lessons,clips])=>{
  bank.caseById = Object.fromEntries(bank.studies.map(study=>[study.id,study]))
  bank.byId = Object.fromEntries(bank.questions.map(q=>[q.id,q]))
  bank.topics = Object.fromEntries(bank.themes.map(t=>[t.id,t]))
  bank.lessons = Object.fromEntries(lessons.map(l=>[l.theme,l]))
  bank.clips = clips
  bank.labs = [...bank.themes,{id:'3.4',domain:'3',name:'Azure Pipelines tutorial',slug:'azure-pipelines',exercises:12,trainer:'labs/azure-pipelines.html'}]
  root.render(<App bank={bank}/>)
}).catch(err=>{
  console.error(err)
  root.render(<div className="panel pad"><h2>Study materials could not load</h2><p>Check your connection and try again.</p><button className="primary" onClick={()=>location.reload()}>Reload</button></div>)
})
