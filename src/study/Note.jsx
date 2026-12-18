import React,{useState} from 'react'
import {useApp} from '../shared'

export function Note({id,draft=''}) {
  const {state,update}=useApp()
  const current=state.notes?.[id]||''
  const [note,write]=useState(current||draft)
  const [saved,report]=useState(false)
  const save=text=>{
    update(s=>({notes:{...s.notes,[id]:text.trim()||undefined}}))
    write(text.trim())
    report(true)
  }
  return <details className="sp-note" open={draft.trim()?true:undefined}>
    <summary>{current?'My rule':'Write a rule to remember'}</summary>
    <label>What clue would change your answer next time?
      <textarea maxLength={420} value={note} onChange={e=>{write(e.target.value);report(false)}} placeholder="If I see …, I’ll check … because …"/>
    </label>
    <div className="between wrap">
      <div className="row"><button className="secondary" disabled={!note.trim()||note.trim()===current} onClick={()=>save(note)}>Save rule</button>
        {current&&<button className="link" onClick={()=>save('')}>Remove rule</button>}</div>
      {saved&&<span role="status">{current?'Saved in Review':'Removed'}</span>}
    </div>
    <small>Saved on this browser. Leave out personal data and credentials.</small>
  </details>
}
