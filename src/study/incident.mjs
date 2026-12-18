export function progressOf(incident,saved={}) {
  const index=Math.max(0,Math.min(incident.steps.length-1,Number.isInteger(saved.index)?saved.index:0))
  const step=incident.steps[index]
  const last=Number.isInteger(saved.last)&&step.choices[saved.last]?saved.last:null
  const correct=last===step.correct
  const done=correct&&index===incident.steps.length-1
  const first=Array.isArray(saved.first)?saved.first.slice(0,index+1):[]
  const helped=Array.isArray(saved.helped)?saved.helped.slice(0,index+1):[]
  return {index,first,helped,last,correct,done,solved:!!saved.solved||done}
}

export function changeIncident(incident,saved,action,selection) {
  const {index,first,helped,last,correct,done,solved}=progressOf(incident,saved)
  const next={index,first,helped,last,solved}
  if(action==='replay') return {solved}
  if(action==='advance'&&correct&&!done) return {...next,index:index+1,last:null}
  if(correct) return next
  if(action==='hint') helped[index]=true
  if(action==='submit'&&Number.isInteger(selection)&&incident.steps[index].choices[selection]) {
    if(!Number.isInteger(first[index])) first[index]=selection
    next.last=selection
    if(index===incident.steps.length-1&&selection===incident.steps[index].correct) next.solved=true
  }
  return next
}

export function firstScore(incident,saved) {
  const {first,helped}=progressOf(incident,saved)
  return incident.steps.filter((step,i)=>!helped[i]&&first[i]===step.correct).length
}
