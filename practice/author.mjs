// The runtime randomizes choices, never the positions in the answer key.
// List the accepted choices first. For matches, each key is a prompt.
export const two = (...o) => ({kind:'multiple',o})
export const distractor = (text,why) => ({text,why})
export const sequence = (...o) => ({kind:'sequence',o})
export const match = pairs => ({kind:'match',rows:Object.keys(pairs),o:Object.values(pairs)})
export const code = (title, text) => ({type:'code',title,text})
export const chart = (title, unit, values) => ({type:'chart',title,unit,values:Object.entries(values)})
export const flow = (title, ...steps) => ({type:'flow',title,steps})
export const table = (title, headings, ...rows) => ({type:'table',title,headings,rows})

export function group(th, skill, reference, items) {
  return items.map(([name,q,response,e,exhibit,source])=>{
    const {o:choices,kind,rows} = Array.isArray(response) ? {o:response,kind:'single'} : response
    const o = choices.map(choice=>choice.text??choice)
    const why = choices.some(choice=>choice.why) ? choices.map(choice=>choice.why||null) : undefined
    const a = kind==='single' ? [0] : kind==='multiple' ? [0,1] : o.map((_,i)=>i)
    return {id:'cp-'+name,th,t:skill,reference:source||reference,kind,q,o,a,e,rows,exhibit,why}
  })
}

export function study(id,title,focus,brief,items) {
  const questions = items.map(([theme,reference,...row])=>{
    const [item]=group(theme,focus,reference,[row])
    return {...item,study:id}
  })
  return {id,title,focus,brief,questions}
}
