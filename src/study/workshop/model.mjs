// Save choices, never generated results. Refreshing a page can recompute the
// exact trace, even if the learner has already selected a different edit.
export function simulate(workshop, index) {
  const patch = workshop.edits[index]
  return workshop.events.map(event => {
    const {actual,why,effect,trace} = workshop.run(event,patch)
    const pass=actual===event.expected&&effect===event.effect
    return {label:event.label,expected:event.expected,expectedEffect:event.effect,actual,why,effect,pass,trace}
  })
}

const valid = (options,i) => Number.isInteger(i) && i>=0 && i<options.length
export function workshopProgress(workshop, saved) {
  const raw = saved || {}
  const prediction = valid(workshop.outcomes,raw.prediction) ? raw.prediction : null
  const last = prediction!==null && valid(workshop.edits,raw.last) ? raw.last : null
  const edit = last!==null && valid(workshop.edits,raw.edit) ? raw.edit : last ?? 0
  const rows = last===null ? [] : simulate(workshop,last)
  const passed = last===edit && rows.every(row=>row.pass)
  const answer = passed && valid(workshop.answers,raw.answer) ? raw.answer : null
  const done = Boolean(workshop.answers[answer]?.correct)
  const solved = done || raw.solved===true
  const runs = Number.isSafeInteger(raw.runs) && raw.runs>0 ? raw.runs : 0
  return {prediction,edit,last,answer,solved,runs,rows,passed,done}
}

// Keep the initial prediction separate from graded application. A learner can
// be wrong on the first observation and still solve the workshop.
export function changeWorkshop(workshop, saved, action, index) {
  const {prediction,edit,last,answer,solved,runs,passed,done} = workshopProgress(workshop,saved)
  const current = {prediction,edit,last,answer,solved,runs}
  if(action==='replay') return {solved}
  if(done) return current
  if(action==='predict' && last===null && valid(workshop.outcomes,index))
    return {...current,prediction:index}
  if(action==='edit' && last!==null && valid(workshop.edits,index))
    return {...current,edit:index,answer:null}
  if(action==='run' && prediction!==null && edit!==last)
    return {...current,last:edit,runs:runs+1}
  if(action==='answer' && passed && valid(workshop.answers,index))
    return {...current,answer:index,solved:solved || workshop.answers[index].correct}
  return current
}
