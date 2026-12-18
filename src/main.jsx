import React, {useEffect, useLayoutEffect, useRef, useState, useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,BookOpen,ClipboardList,SquareTerminal,Headphones,AudioLines,ChartNoAxesColumn,Bookmark,Settings,Flame,Search,Menu,CalendarDays,ArrowUpRight,ChevronRight,GraduationCap,X} from 'lucide-react'
import {Context,useApp,go,guide,niceDate,Dialog,DomainIcon,labKey} from './shared'
import {localDay,makeSession,summarize,streak,restorePractice,complete} from './engine.mjs'
import {Dashboard, Progress, Bookmarks, SettingsPage} from './Dashboard'
import {Labs, Media} from './Library'
import {Study} from './study/Study'
import {calendar,initializePlan,dayAssignments} from './study/planner.mjs'
import {ms} from './study/course.mjs'
import {PlanEditor} from './study/Plan'
import {findTopics,findWorkshops} from './study/search.mjs'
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
function loadProgress(bank,data) {
  try {return initializePlan(restorePractice(bank,{...initial,...data}))}
  catch {return initializePlan(initial)}
}

function Sidebar({current,show,close}) {
  const {state,modal} = useApp()
  function keepFocus(event) {
    if(!show||event.key!=='Tab') return
    const buttons=event.currentTarget.querySelectorAll('a[href],button:not(:disabled)')
    const first=buttons[0],last=buttons[buttons.length-1]
    if(event.shiftKey?event.target===first:event.target===last) {
      event.preventDefault()
      ;(event.shiftKey?last:first).focus()
    }
  }
  const days = Math.round((Date.parse(state.exam)-Date.parse(localDay()))/86400000)
  const link = ([path,label,Icon]) => <a key={path} href={'#/'+path} onClick={close} aria-current={current===path?'page':undefined}><Icon/>{label}</a>
  return <>
    {show && <div className="shade" onClick={close}/>}
    <aside id="course-menu" className={show?'open':''} role={show?'dialog':undefined} aria-modal={show||undefined} aria-label="Course navigation" onKeyDown={keepFocus}>
      <div className="brandRow"><a className="brand" href="#/" onClick={close}><img width="39" src="./mark.svg" alt=""/>CloudPrep</a><button className="mobile icon" title="Close navigation" onClick={close}><X/></button></div>
      <button className="course" onClick={()=>modal('exam')}>
        <svg width="30" height="30" viewBox="0 0 32 30" aria-hidden="true"><path fill="#1076c8" d="M10 1h10L11 29H0Z"/><path fill="#20aeed" d="M11 1h11l10 28H21Z"/><path fill="#1153a3" d="M8 16h17l5 13h-9Z"/></svg>
        <span><strong>AZ-400</strong><small>DevOps Engineer</small></span><ChevronRight size={16}/>
      </button>
      <nav aria-label="Study tools">{pages.slice(0,6).map(link)}<hr/>{pages.slice(6,8).map(link)}</nav>
      <div className="sideFoot">
        <button className="countdown" onClick={()=>modal('date')}><span><CalendarDays size={18}/>{state.exam?'Exam date':'Plan your exam'}</span>
          {state.exam?<><strong>{days>0?days+(days===1?' day left':' days left'):days===0?'Exam day':'Date passed'}</strong><small>{niceDate(state.exam)}</small></>:<span className="link">Set exam date <ChevronRight size={15}/></span>}
        </button>
        <nav aria-label="Preferences">{link(pages[8])}</nav>
      </div>
    </aside>
  </>
}

function Overlay({kind,close}) {
  const {bank,modal} = useApp()
  const [query,setQuery] = useState('')
  if(kind==='date') return <PlanEditor close={close}/>
  if (kind==='exam') return <Dialog title="AZ-400 exam guide" close={close}>
    <h3>Designing and Implementing Microsoft DevOps Solutions</h3>
    <p>CloudPrep is an independent study tool based on the July 27, 2026 skills outline. The practice questions are unofficial. Microsoft has announced retirement on February 1, 2027.</p>
    <div className="stack">{[[guide,'Microsoft study guide'],[ms.assessment,'AI Skills Navigator practice assessment'],[ms.demo,'Exam sandbox'],[ms.exam,'Exam details and scheduling']].map(([href,name])=><a key={name} className="link" href={href} target="_blank" rel="noreferrer">{name}<ArrowUpRight size={16}/></a>)}</div>
    <div className="buttons"><button className="primary" onClick={()=>modal('date')}>Set exam date</button></div>
  </Dialog>
  const results=findTopics(bank,query)
  const matches=findWorkshops(query)
  return <Dialog title="Search study topics" close={close}>
    <input type="search" autoFocus aria-label="Search topics" placeholder="Try YAML, Git or testing" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="scroll">
      {matches.map(w=><a className="line" key={w.id} onClick={close} href={'#/study/workshop/'+w.id}><SquareTerminal size={19}/><span>{w.title}<small>Workshop · {w.minutes} min</small></span><ChevronRight/></a>)}
      {results.map(t=><a className="line" key={t.id} onClick={close} href={'#/study/'+t.id}><DomainIcon id={t.domain}/><span>{t.name}<small>{t.id} · Lesson, lab and quiz</small></span><ChevronRight/></a>)}
      {!results.length&&!matches.length && <p>No topics found. Try a different keyword.</p>}</div>
  </Dialog>
}

function App({bank}) {
  const [state,setState] = useState(()=>loadProgress(bank,read(key,null)??read('cloudprep.az400.v1',{})))
  const synchronized=useRef(null)
  const [path,setPath] = useState(location.hash)
  const [open,menu] = useState(false)
  const opener=useRef(null)
  const wasOpen=useRef(false)
  useLayoutEffect(()=>{
    if(open) document.querySelector('#course-menu button.mobile')?.focus()
    else if(wasOpen.current) opener.current?.focus({preventScroll:true})
    wasOpen.current=open
  },[open])
  useEffect(()=>{
    const layout=matchMedia('(max-width:1000px)')
    const resize=()=>{if(!layout.matches) menu(false)}
    layout.addEventListener('change',resize)
    return ()=>layout.removeEventListener('change',resize)
  },[])
  const [overlay,modal] = useState('')
  const [confirm,ask] = useState(null)
  const [issue,warn] = useState(false)
  const [tick,refresh] = useState(Date.now())
  const update = patch => setState(prev=>({...prev,...(typeof patch==='function'?patch(prev):patch)}))
  useLayoutEffect(()=>{
    const text=JSON.stringify(state)
    if(text===synchronized.current) return
    try {
      localStorage.setItem(key,text)
      synchronized.current=text
      warn(false)
    } catch {warn(true)}
  },[state])
  // A second tab may be open on the plan or following the same session.
  // Use only the latest local write. Do not echo it back to the sender.
  useEffect(()=>{
    function receive(event) {
      if(event.key!==key&&event.key!==null) return
      try {
        if(event.storageArea!==localStorage) return
        const text=localStorage.getItem(key)
        if(text!==event.newValue||text===synchronized.current) return
        const next=loadProgress(bank,text?JSON.parse(text):initial)
        synchronized.current=JSON.stringify(next)
        setState(next)
        if(!text) {ask(null);modal('')}
      } catch {warn(true)}
    }
    window.addEventListener('storage',receive)
    return ()=>window.removeEventListener('storage',receive)
  },[bank])
  useEffect(()=>{
    function navigate() {
      menu(false);modal('');ask(null);setPath(location.hash);window.scrollTo(0,0)
    }
    function shortcuts(e) {
      if(e.key==='Escape'&&!document.querySelector('dialog[open]')) menu(false)
      if(e.key==='/' && !/input|textarea|select/i.test(e.target.tagName) && !document.querySelector('dialog')) {
        e.preventDefault();modal('search')
      }
    }
    const bump = ()=>refresh(Date.now())
    const timer = setInterval(bump,60000)
    window.addEventListener('hashchange',navigate)
    window.addEventListener('keydown',shortcuts)
    window.addEventListener('storage',bump)
    document.addEventListener('visibilitychange',bump)
    return ()=>{clearInterval(timer);window.removeEventListener('hashchange',navigate);window.removeEventListener('keydown',shortcuts);window.removeEventListener('storage',bump);document.removeEventListener('visibilitychange',bump)}
  },[])
  const [route,sub='',detail=''] = path.replace(/^#\/?/,'').split('/')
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
  const labs = useMemo(()=>bank.labs.map(l=>{
    const stored=read(labKey(l.slug),[])
    const completed=Array.isArray(stored)?stored:[]
    return {...l,completed,done:completed.length}
  }),[bank,path,tick])
  const today=localDay()
  const schedule=useMemo(()=>calendar(state,today),[state.exam,state.plan,today])
  useEffect(()=>{
    if(state.assignments?.[today]) return
    update(prev=>({assignments:{...prev.assignments,[today]:dayAssignments(bank,prev,schedule)}}))
  },[today,state.assignments,schedule,bank])
  const dayCount = streak(state.days)
  function start(config,replace=false) {
    if(state.active && !replace) {ask(config);return}
    const active = makeSession(bank,state,config)
    if(active) {
      ask(null);update({active});go('session')
    }
  }
  return <Context.Provider value={{bank,state,stats,labs,update,modal,start,sub,detail,schedule}}>
    {!open&&<a href="#page-content" className="cp-skip" onClick={event=>{
      event.preventDefault()
      document.getElementById('page-content')?.focus()
    }}>Skip to content</a>}
    <Sidebar current={['session','result'].includes(current)?'practice':current} show={open} close={()=>menu(false)}/>
    <main className="workspace" inert={open}>
      <header>
        <button className="mobile icon" title="Open navigation" ref={opener} aria-controls="course-menu" aria-expanded={open} onClick={()=>menu(true)}><Menu/></button>
        <h1>{label}</h1>
        <button className="search" title="Search topics" onClick={()=>modal('search')}><Search size={18}/><span>Search topics...</span><kbd>/</kbd></button>
        <a href="#/progress" className="streak" aria-label={dayCount+' day streak'} title="Days with questions answered"><Flame size={21}/><span>{dayCount} day streak</span></a>
        <a className="avatar" href="#/settings" title="Profile settings">{state.name ? state.name.split(' ').filter(Boolean).map(s=>s[0]).slice(0,2).join('').toUpperCase() : <GraduationCap size={23}/>}</a>
      </header>
      <span className="cp-content-start" id="page-content" tabIndex={-1}>{label} content</span>
      {issue && <p role="alert">Browser storage is unavailable or full. Changes may be lost when you reload.</p>}
      {expired&&current!=='session'&&current!=='result'&&
        <div className="cp-expired between panel" role="status">
          <a className="link" href={'#/result/'+expired.start}>Time expired. Review your mock exam <ChevronRight size={17}/></a>
          <button className="icon" aria-label="Dismiss mock result" onClick={()=>update({expiredResult:null})}><X size={16}/></button>
        </div>}
      <Page key={path}/>
    </main>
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
