import React, {createContext, useContext, useLayoutEffect, useRef} from 'react'
import {Workflow, GitBranch, Layers, ShieldCheck, Activity, ChevronRight, X, ArrowLeft, Bookmark} from 'lucide-react'

export const Context = createContext(null)
export const useApp = () => useContext(Context)
export const go = path => { location.hash = '/'+path }
export const guide = 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-400'
export const niceDate = key => new Date(key+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
export const duration = s => Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export const number = n => n.toLocaleString('en-US')
export const labKey = slug => 'az400:lab:'+slug+':done'
export const colorNames = ['purple','teal','blue','orange','pink']
const icons = [Workflow,GitBranch,Layers,ShieldCheck,Activity]
export function DomainIcon({id}) {
  const Icon = icons[id-1]
  return <span className={'tile '+colorNames[id-1]}><Icon size={20}/></span>
}
export function Inline({text=''}) {
  return String(text).split(/\x60([^\x60]+)\x60/g).map((s,i)=>i%2?<code key={i}>{s}</code>:s)
}
export function Meter({value}) {
  return <span className="meter" role="progressbar" aria-valuenow={value} aria-label="Progress"><span style={{width:value+'%'}}/></span>
}
export function Save({id}) {
  const {state,update} = useApp()
  const on = state.saved.includes(id)
  return <button className={'icon '+(on?'on':'')} aria-pressed={on} title={on?'Remove bookmark':'Bookmark question'} onClick={()=>update({saved:on?state.saved.filter(q=>q!==id):[...state.saved,id]})}><Bookmark fill={on?'currentColor':'none'}/></button>
}
export function PanelTop({title,to,label,children}) {
  return <div className="panelTop"><h2>{title}</h2>{children || (to && <a className="link" href={'#/'+to}>{label}<ChevronRight size={16}/></a>)}</div>
}
export function Back({to,children}) {
  return <a className="back" href={'#/'+to}><ArrowLeft size={17}/>{children}</a>
}
export function Dialog({title,children,close}) {
  const ref = useRef(null)
  // Closing before React detaches the dialog restores focus to its opener.
  useLayoutEffect(()=>{
    const el = ref.current
    el.showModal()
    el.querySelector('input[type="search"]')?.focus()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} aria-label={title} onCancel={close} onClick={e=>{ if(e.target === ref.current) close() }}>
    <div className="dialogBody"><PanelTop title={title}><button className="icon" title="Close" onClick={close}><X/></button></PanelTop>{children}</div>
  </dialog>
}
export function Action({icon:Icon,color,title,subtitle,...props}) {
  return <button className="action panel" {...props}><span className={'tile '+color}><Icon/></span><span><strong>{title}</strong><small>{subtitle}</small></span></button>
}
export function Filter({value,change,all='All domains',topics=false}) {
  const {bank} = useApp()
  return <select value={value} onChange={e=>change(e.target.value)} aria-label="Select domain or topic">
    <option value="">{all}</option>
    {bank.domains.map(d=><React.Fragment key={d.id}><option value={d.id}>{d.name}</option>
      {topics && bank.themes.filter(t=>t.domain===d.id).map(t=><option key={t.id} value={t.id}>{t.id} · {t.name}</option>)}
    </React.Fragment>)}
  </select>
}
