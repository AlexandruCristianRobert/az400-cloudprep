import React, {useState} from 'react'
import {ArrowRight,ArrowUpRight,CheckCircle2,ChevronRight,Play,Expand,Video,Headphones,Volume2} from 'lucide-react'
import {useApp,DomainIcon,Back,Filter,duration,Meter} from './shared'
import {percent} from './engine.mjs'
import {labDone} from './study/planner.mjs'
import targets from '../study/labs.json'

export function Labs() {
  const {labs,sub,detail} = useApp()
  const [filter,change] = useState('')
  const [visit,reopen] = useState(0)
  const lab = labs.find(t=>t.slug===sub)
  if(lab) {
    const target=Object.values(targets).flat().find(t=>t.slug===sub&&String(t.index+1)===detail)
    const source='./'+lab.trainer+(target?'?module='+detail:'')
    const done=target&&labDone(labs,target)
    return <div className="labShell">
      <div className="between wrap">
        {target?<><Back to="study">Study path</Back>
          <a className="link" href={'#/study/'+lab.id+'/resources'}>Lesson {lab.id}</a>
          <span role="status" className="row">{done&&<CheckCircle2 size={17} className="green"/>}
            {done?'Solved':'Goal'} · {target.title}</span>
          <button type="button" className="link" onClick={()=>reopen(n=>n+1)}>Reopen goal</button></>:<Back to="labs">All labs</Back>}
        <a className="link" href={source} target="_blank" rel="noreferrer">Open full screen <Expand size={16}/></a>
      </div>
      <iframe key={visit} src={source} title={lab.name}/>
    </div>
  }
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
