import React, {useState} from 'react'
import {ArrowRight,ArrowUpRight,Check,CheckCircle2,BookOpen,AudioLines,SquareTerminal,Lightbulb,ChevronRight,Play,Expand,Video,Headphones,Volume2} from 'lucide-react'
import {useApp,DomainIcon,PanelTop,Back,Filter,duration,Meter} from './shared'
import {Read,useVoice} from './Voice'
import {percent} from './engine.mjs'
import {simulations} from './practice/simulations.mjs'
import {SimulationLink} from './practice/SimulationLink'

export function Study() {
  const {bank,sub,state,stats} = useApp()
  const topic = bank.topics[sub]
  const [filter,change] = useState(stats.some(d=>d.id===sub)?sub:'')
  if(topic) return <Lesson topic={topic}/>
  return <div className="stack">
    <div className="between wrap"><h2>{state.learned.length} of {bank.themes.length} lessons complete</h2><Filter value={filter} change={change}/></div>
    {stats.filter(d=>!filter||d.id===filter).map(d=><section className="panel pad" key={d.id}>
      <div className="row domainTitle"><DomainIcon id={d.id}/><h2>{d.name}</h2><small>{d.weight} of exam</small></div>
      {bank.themes.filter(t=>t.domain===d.id).map(t=><a className="line" key={t.id} href={'#/study/'+t.id}>
        {state.learned.includes(t.id)?<CheckCircle2 className="green" aria-label="Completed"/>:<span className="seq">{t.id}</span>}
        <span>{t.name}<small>{bank.lessons[t.id].title}</small></span><ChevronRight size={18}/></a>)}
      <a className="link" href={'#/practice/'+d.id}>Practice this domain <ArrowRight size={15}/></a>
    </section>)}
  </div>
}

function Lesson({topic:t}) {
  const {bank,update,state,start} = useApp()
  const lesson = bank.lessons[t.id]
  const voice = useVoice()
  const done = state.learned.includes(t.id)
  const audio = {clips:[t.id]}
  const clips = bank.clips.filter(c=>c.theme===t.id)
  return <div className="narrow stack">
    <Back to={'study/'+t.domain}>{bank.domains[t.domain-1].name}</Back>
    <article className="panel pad reading">
      <small>{t.id} · {t.name}</small>
      <h2>{lesson.title}</h2>
      <p className="lead">{lesson.intro}</p>
      <div className="row"><Read voice={voice} audio={audio} label="Listen to lesson"/><a className="secondary" href={'#/voice/'+t.id}><AudioLines size={17}/>Voice practice</a></div>
      {voice.notice&&<p role="status">{voice.notice}</p>}
      <ol className="steps">{lesson.steps.map(step=><li key={step.title}><h3>{step.title}</h3><p>{step.body}</p></li>)}</ol>
      <h3>{lesson.example.title}</h3>
      <pre>{lesson.example.code}</pre><p>{lesson.example.explanation}</p>
      <div className="feedback"><strong className="row"><Lightbulb size={18}/>Watch out</strong><p>{lesson.trap}</p></div>
      <h3>Test your recall</h3>
      {lesson.recall.map(r=><details key={r.prompt}><summary>{r.prompt}</summary><p>{r.answer}</p></details>)}
      <div className="buttons"><button className={done?'secondary':'primary'} onClick={()=>update({learned:done?state.learned.filter(id=>id!==t.id):[...state.learned,t.id]})}><Check size={18}/>{done?'Completed · Undo':'Mark complete'}</button>
      <a className="link" href={lesson.source} target="_blank" rel="noreferrer">Read documentation<ArrowUpRight size={16}/></a></div>
    </article>
    <div className="panel pad">
      <PanelTop title="Put it into practice"/>
      {clips.map(c=><a key={c.id} className="line" href={'#/media/'+c.id}><Play size={18}/><span>{c.title}<small>Video and audio · {duration(c.duration)}</small></span><ChevronRight/></a>)}
      {simulations.filter(sim=>sim.theme===t.id).map(sim=><SimulationLink key={sim.id} sim={sim}/>)}
      <a className="line" href={'#/labs/'+t.slug}><SquareTerminal size={19}/><span>Open the lab<small>{t.exercises} interactive exercises</small></span><ChevronRight/></a>
      <button className="line" onClick={()=>start({title:t.name,filter:t.id,mode:'quiz',level:'core',count:10})}><BookOpen size={19}/><span>Practice questions<small>10 core questions with explanations</small></span><ChevronRight/></button>
      <button className="line" onClick={()=>start({title:t.name+' · Challenge',filter:t.id,mode:'quiz',level:'challenge',count:5})}><BookOpen size={19}/><span>Challenge set<small>5 decisions using real-world scenarios</small></span><ChevronRight/></button>
    </div>
  </div>
}

export function Labs() {
  const {labs,sub} = useApp()
  const [filter,change] = useState('')
  const lab = labs.find(t=>t.slug===sub)
  if(lab) return <div className="labShell">
    <div className="between wrap"><Back to="labs">All labs</Back><a className="link" href={'./'+lab.trainer} target="_blank" rel="noreferrer">Open full screen <Expand size={16}/></a></div>
    <iframe src={'./'+lab.trainer} title={lab.name}/>
  </div>
  return <div className="stack"><div className="between wrap"><h2>Interactive exercises</h2><Filter value={filter} change={change}/></div>
    <div className="panel pad">
      {labs.filter(t=>!filter||t.domain===filter).map(t=><a className="line labLine" href={'#/labs/'+t.slug} key={t.slug}><DomainIcon id={t.domain}/>
        <span>{t.name}<small>{t.done} of {t.exercises} exercises completed</small></span>
        <Meter value={percent(t.done,t.exercises)}/><ChevronRight/></a>)}
    </div>
    <small>Labs run as local simulations. No cloud subscriptions or Azure resources are required.</small>
  </div>
}

export function Media() {
  const {bank,sub} = useApp()
  const [filter,change] = useState('')
  const [audio,audioOnly] = useState(false)
  const c = bank.clips.find(c=>c.id===sub)
  if(c) return <div className="narrow stack">
    <Back to="media">Media library</Back>
    <section className="panel pad stack">
      <h2>{c.title}</h2>
      <div className="row">{[false,true].map(a=><button key={String(a)} className={a===audio?'primary':'secondary'} aria-pressed={a===audio} onClick={()=>audioOnly(a)}>{a?<><Headphones size={17}/>Audio</>:<><Video size={17}/>Video</>}</button>)}</div>
      {audio?<audio src={'./media/'+c.id+'.mp3'} controls preload="metadata"/>:<video controls playsInline preload="metadata" poster={'./media/'+c.id+'.jpg'} src={'./media/'+c.id+'.mp4'}>
        <track kind="captions" label="English" srcLang="en" src={'./media/'+c.id+'.vtt'}/>
      </video>}
      <p>{c.description}</p>
      <details><summary>Transcript</summary><p className="transcript">{c.transcript}</p></details>
      <div className="row"><a className="secondary" href={'#/study/'+c.theme}>Open lesson</a><a href={'#/practice/'+c.theme} className="primary">Practice topic <ArrowRight size={17}/></a></div>
      <a className="link" target="_blank" rel="noreferrer" href={c.source}>Technical reference<ArrowUpRight size={16}/></a>
    </section>
  </div>
  const clips = bank.clips.filter(c=>!filter||c.domain===filter)
  return <div className="stack">
    <div className="between wrap"><h2>Video and audio lessons</h2><Filter value={filter} change={change}/></div>
    <div className="mediaList">{clips.map(c=><a key={c.id} href={'#/media/'+c.id} className="panel mediaLink">
      <div><img src={'./media/'+c.id+'.jpg'} alt=""/><span><Play size={13} fill="white"/>{duration(c.duration)}</span></div>
      <h3>{c.title}</h3><p>{c.description}</p>
    </a>)}</div>
    <h2>Listen to study notes</h2>
    <div className="panel pad">
      {bank.themes.filter(t=>!filter||t.domain===filter).map(t=><a className="line" href={'#/study/'+t.id} key={t.id}><Volume2 size={19}/><span>{t.name}</span><ChevronRight size={18}/></a>)}
    </div>
  </div>
}
