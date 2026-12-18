import {localDay} from '../../engine.mjs'
import {simulations} from '../../practice/simulations.mjs'
import {workshops} from '../workshop/catalog.mjs'
import {writing} from '../course.mjs'

const format='cloudprep.az400.progress.v1'
export const maxBytes=256*1024
const challenges=simulations.flatMap(s=>s.levels.map((_,i)=>s.id+':'+i))
const workshopIds=[...workshops.map(w=>w.id),...Object.values(writing).map(([id])=>'write-'+id)]

// Only the score travels. A practice case can also be finished outside the plan.
function caseResult(state,id) {
  const logged=state.studyLog?.['case:'+id]
  if(logged) return logged
  const result=state.history?.find(h=>h.mode==='case'&&h.study===id&&
    h.items.some(item=>item.selected.some(Number.isInteger)))
  if(result) return {score:result.score,count:result.items.length}
}

function answer({right,level,tries,hits,day,due,firstRight,unsure,retained,example}) {
  return {right,level,tries,hits,day,due,firstRight,unsure,retained,
    example:example&&{day:example.day,order:example.order,selected:example.selected}}
}

export function exportProgress(bank,state) {
  const checks={},cases={}
  for(const {id} of bank.themes) {
    const result=state.studyLog?.['check:'+id]
    if(result) checks[id]={score:result.score,count:result.count}
  }
  for(const {id} of bank.studies) {
    const result=caseResult(state,id)
    if(result) cases[id]={score:result.score,count:result.count}
  }
  const text=JSON.stringify({
    format,checks,cases,
    records:Object.fromEntries(Object.entries(state.records).map(([id,r])=>[id,answer(r)])),
    saved:state.saved,learned:state.learned,oral:state.oral,
    fieldwork:bank.themes.filter(t=>state.fieldwork?.[t.id]?.solved).map(t=>t.id),
    workshops:workshopIds.filter(id=>state.workshops?.[id]?.solved),
    challenges:challenges.filter(key=>{
      const [id,i]=key.split(':')
      return state.simulations?.[id]?.[i]?.solved
    })
  })
  // Never offer a download that this version cannot safely read back.
  readProgress(bank,text)
  return text
}

function check(valid) {
  if(!valid) throw new Error('Invalid CloudPrep progress')
}
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
const fields=(value,allowed)=>object(value)&&Object.keys(value).every(key=>allowed.includes(key))
const date=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value

function validateAnswer(q,r,tomorrow) {
  check(fields(r,['right','level','tries','hits','day','due','firstRight','unsure','retained','example']))
  check(typeof r.right==='boolean'&&integer(r.tries,1,1e6)&&integer(r.hits,0,r.tries))
  check(date(r.day)&&r.day<=tomorrow&&date(r.due))
  if(r.right) {
    check(integer(r.level,1,Math.min(5,r.hits)))
    check(r.due>r.day&&Date.parse(r.due)-Date.parse(r.day)<=30*86400000)
  } else check(r.hits<r.tries&&r.level===0&&r.due===r.day)
  // Older answer records predate the recall and uncertainty fields.
  for(const flag of [r.firstRight,r.unsure]) check(flag===undefined||typeof flag==='boolean')
  if(r.firstRight!==undefined) check(r.firstRight?r.hits>0:r.hits<r.tries)
  check(r.retained===undefined||integer(r.retained,0,r.right&&!r.unsure?r.hits-1:0))
  if(r.example===undefined) return
  check(fields(r.example,['day','order','selected']))
  const {day,order,selected}=r.example
  const n=q.o.length
  const indices=a=>a.every(i=>integer(i,0,n-1))&&new Set(a).size===a.length
  check(date(day)&&day<=r.day&&Array.isArray(order)&&order.length===n&&indices(order))
  check(Array.isArray(selected)&&selected.length<=n)
  // An expired mock can leave a partially answered matching question.
  if(q.kind==='match') check(selected.length===q.rows.length)
  if(q.kind==='single') check(selected.length===1)
  const choices=q.kind==='match'?selected.filter(i=>i!==null):selected
  check(choices.length>0&&indices(choices))
}

export function readProgress(bank,text) {
  check(typeof text==='string'&&text.length<=maxBytes&&new TextEncoder().encode(text).length<=maxBytes)
  const data=JSON.parse(text)
  check(fields(data,['format','records','saved','learned','oral','fieldwork','checks','cases','workshops','challenges'])&&data.format===format)
  const questions=new Set(bank.questions.map(q=>q.id))
  const topics=new Set(bank.themes.map(t=>t.id))
  const cards=new Set(Object.values(bank.lessons).flatMap(l=>l.recall.map((_,i)=>l.theme+'-'+i)))
  function list(values,allowed) {
    check(Array.isArray(values)&&values.length<=allowed.size&&new Set(values).size===values.length&&values.every(id=>allowed.has(id)))
  }
  list(data.saved,questions)
  list(data.learned,topics)
  list(data.fieldwork,topics)
  list(data.workshops,new Set(workshopIds))
  list(data.challenges,new Set(challenges))
  check(object(data.records)&&object(data.oral))
  const tomorrow=localDay(Date.now(),1)
  for(const [id,r] of Object.entries(data.records)) {
    check(questions.has(id))
    validateAnswer(bank.byId[id],r,tomorrow)
  }
  for(const [key,value] of Object.entries(data.oral)) {
    check(cards.has(key)&&(value===-1||integer(value,1,Date.now()+86400000)))
  }
  function scores(results,questionCount) {
    check(object(results))
    for(const [id,r] of Object.entries(results)) {
      const n=questionCount(id)
      check(n&&fields(r,['score','count'])&&r.count===n&&integer(r.score,0,n))
    }
  }
  scores(data.checks,id=>topics.has(id)?3:0)
  scores(data.cases,id=>bank.studies.find(s=>s.id===id)?.ids.length)
  return data
}

// Called for the preview and again with the latest destination state on confirm.
export function previewProgress(state,data) {
  const patch={},summary={}
  let skipped=0
  function missing(label,ids,exists) {
    const added=ids.filter(id=>!exists(id))
    if(added.length) summary[label]=added.length
    skipped+=ids.length-added.length
    return added
  }
  function put(section,id,value) {
    patch[section]??={...state[section]}
    patch[section][id]=value
  }
  for(const [key,label] of [['saved','Bookmarks'],['learned','Lessons read']]) {
    const added=missing(label,data[key],id=>state[key].includes(id))
    if(added.length) patch[key]=[...state[key],...added]
  }
  for(const [key,label] of [['records','Question records'],['oral','Voice self-checks']]) {
    const added=missing(label,Object.keys(data[key]),id=>Object.hasOwn(state[key],id))
    for(const id of added) put(key,id,data[key][id])
  }
  for(const id of missing('Independent checks',Object.keys(data.checks),id=>state.studyLog?.['check:'+id]))
    put('studyLog','check:'+id,data.checks[id])
  for(const id of missing('Practice cases',Object.keys(data.cases),id=>caseResult(state,id)))
    put('studyLog','case:'+id,data.cases[id])
  // Add earned credit without replacing the learner's current draft or choices.
  for(const [key,label] of [['fieldwork','Guided cases'],['workshops','Workshops']]) {
    for(const id of missing(label,data[key],id=>state[key]?.[id]?.solved))
      put(key,id,{...state[key]?.[id],solved:true})
  }
  for(const key of data.challenges) {
    const [id,i]=key.split(':')
    const levels=patch.simulations?.[id]||state.simulations?.[id]
    if(levels?.[i]?.solved) {skipped++;continue}
    put('simulations',id,{...levels,[i]:{...levels?.[i],solved:true}})
    summary['Simulation challenges']=(summary['Simulation challenges']||0)+1
  }
  return {patch,summary,skipped}
}
