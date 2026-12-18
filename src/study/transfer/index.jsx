import React,{useRef,useState} from 'react'
import {Download,Upload} from 'lucide-react'
import {Dialog,useApp} from '../../shared'
import {exportProgress,maxBytes,previewProgress,readProgress} from './progress.mjs'

export default function Transfer() {
  const {bank,state,update}=useApp()
  const input=useRef(null)
  const [reading,setReading]=useState(false)
  const [message,report]=useState('')
  const [pending,preview]=useState(null)
  const plan=pending&&previewProgress(state,pending)
  function download() {
    try {
      const file=new Blob([exportProgress(bank,state)],{type:'application/json'})
      const link=document.createElement('a')
      link.href=URL.createObjectURL(file)
      link.download='cloudprep-az400-progress.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      report('Open Settings on the other site and choose Import progress. Keep your file private.')
    } catch {
      report('Couldn’t create a valid progress file. Your work is still here.')
    }
  }
  async function choose(event) {
    const file=event.target.files[0]
    event.target.value=''
    if(!file) return
    if(file.size>maxBytes) return report('Choose a CloudPrep JSON file of 256 KB or less. Nothing changed.')
    report('')
    setReading(true)
    try {
      const data=readProgress(bank,await file.text())
      if(Object.keys(previewProgress(state,data).summary).length) preview(data)
      else report('Nothing new to add from this file. Your progress is unchanged.')
    } catch {
      report('Couldn’t read this file. Choose a progress file exported from this version of CloudPrep AZ-400. Nothing changed.')
    } finally {setReading(false)}
  }
  function apply() {
    update(prev=>previewProgress(prev,pending).patch)
    preview(null)
    report('Progress added. Existing answers and settings were kept.')
  }
  return <section className="panel pad">
    <h2>Transfer study progress</h2>
    <p>Export a file here, then import it in Settings on the other site or browser. You’ll review the changes first. CloudPrep never uploads the file.</p>
    <small>Includes answers and review dates, bookmarks, lessons read, voice self-checks, cases, independent checks, workshops and simulation challenges. Your name, settings, plan, streak, sessions, notes, drafts and lab progress stay here.</small>
    <div className="buttons">
      <button className="secondary" type="button" onClick={download} disabled={reading}><Download size={17}/>Export progress</button>
      <button className="secondary" type="button" onClick={()=>input.current.click()} disabled={reading}><Upload size={17}/>Import progress</button>
      <input ref={input} type="file" accept=".json,application/json" hidden aria-label="CloudPrep progress file" onChange={choose}/>
    </div>
    <p role="status">{reading?'Checking file…':message}</p>
    {plan&&<Dialog title="Review import" close={()=>preview(null)}>
      <p>CloudPrep will add the following progress to this browser. Your existing answers, scores and drafts stay as they are.</p>
      {Object.entries(plan.summary).map(([label,count])=><div className="between" key={label}><span>{label}</span><strong>{count}</strong></div>)}
      {plan.skipped>0&&<p>Already here and skipped · {plan.skipped}</p>}
      <div className="buttons">
        <button className="primary" type="button" onClick={apply} disabled={!Object.keys(plan.summary).length}>Add progress</button>
        <button className="secondary" type="button" onClick={()=>preview(null)}>Cancel</button>
      </div>
    </Dialog>}
  </section>
}
