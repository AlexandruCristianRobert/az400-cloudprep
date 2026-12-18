import course from './course.json' with {type:'json'}
import references from './references.json' with {type:'json'}
import processes from './processes.mjs'
import source from './source.mjs'
import pipelines from './pipelines.mjs'
import security from './security.mjs'
import monitoring from './monitoring.mjs'
import advanced from './advanced.mjs'
import cases from './cases.mjs'

const drills = [...processes, ...source, ...pipelines, ...security, ...monitoring, ...advanced]
const questions = [...drills, ...cases.flatMap(study => study.questions)]
const themes = course.themes.map(theme => ({
  ...theme, topics: Object.fromEntries(drills.filter(item=>item.th===theme.id).map(item=>[item.t,item.t]))
}))
const studies = cases.map(({questions, ...details})=>({...details,ids:questions.map(q=>q.id)}))

export default {
  domains:course.domains, themes, studies, questions,
  references:Object.fromEntries([...new Set(questions.map(q=>q.reference))].map(id=>{
    if(!references[id]) throw new Error('Missing practice reference '+id)
    return [id,references[id]]
  }))
}
