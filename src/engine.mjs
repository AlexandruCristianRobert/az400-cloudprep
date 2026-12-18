export function localDay(date = new Date(), delta = 0) {
  const d = new Date(date)
  d.setDate(d.getDate() + delta)
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}

export function streak(days, date = new Date()) {
  const offset = days[localDay(date)] ? 0 : 1
  let count = 0
  while (days[localDay(date, -offset-count)] > 0) count++
  return count
}

export const percent = (n, total) => total ? Math.round(n / total * 100) : 0
export const positional = q => q.kind==='sequence'||q.kind==='match'
export function isAnswered(q, selected=[]) {
  return selected.length===q.a.length && new Set(selected).size===selected.length &&
    selected.every(i=>Number.isInteger(i)&&i>=0&&i<q.o.length)
}
export function isRight(q, selected=[]) {
  return isAnswered(q,selected) && q.a.every((v,i)=>positional(q)?selected[i]===v:selected.includes(v))
}
export function assignMatch(selected, row, value) {
  const next = [...selected]
  const previous = next.indexOf(value)
  if(value!==null && previous!==-1) next[previous]=next[row]??null
  next[row]=value
  return next
}

// Keep settings, study days, lessons and oral recall independent of the bank.
export function restorePractice(bank, state) {
  const exists = id => Object.hasOwn(bank.byId,id)
  const valid = s => s?.items?.length && s.items.every(item=>{
    if(!exists(item.id)) return false
    const n=bank.byId[item.id].o.length
    return Array.isArray(item.order) && item.order.length===n &&
      item.order.every(i=>Number.isInteger(i)&&i>=0&&i<n) &&
      new Set(item.order).size===n && Array.isArray(item.selected)
  })
  return {...state,
    records:Object.fromEntries(Object.entries(state.records).filter(([id])=>exists(id))),
    saved:state.saved.filter(exists), history:state.history.filter(valid),
    active:valid(state.active)&&state.active.items[state.active.index]?state.active:null}
}
export const shuffle = values => {
  const result = [...values]
  for (let i=result.length-1; i>0; i--) {
    const j = Math.floor(Math.random() * (i+1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
export function summarize(bank, records) {
  return bank.domains.map(d => {
    const qs = bank.questions.filter(q => q.th.startsWith(d.id+'.'))
    const seen = qs.map(q => records[q.id]).filter(Boolean)
    const right = seen.filter(r => r.right).length
    return {...d, total:qs.length, seen:seen.length, right, coverage:percent(seen.length,qs.length), accuracy:percent(right,seen.length)}
  })
}

// Rotate through unseen material, then revisit the earliest scheduled item.
function draw(pool, n, records) {
  return shuffle(pool).sort((a,b) => (records[a.id]?.due || '').localeCompare(records[b.id]?.due || '')).slice(0,n)
}
// A correctly answered group of similar questions earns a representative
// review. Keep ALL misses and uncertain responses until recalled independently.
// Insertion order preserves the same representative through the review cycle.
export function reviewIds(bank,records) {
  const skills=new Set()
  const ids=new Set()
  for(const [id,r] of Object.entries(records)) {
    const q=bank.byId[id]
    if(!q) continue
    const skill=q.th+'|'+q.t
    if(!skills.has(skill)||!r.right||r.unsure||r.hits<r.tries&&!r.retained) ids.add(id)
    skills.add(skill)
  }
  return ids
}
export function dueIds(bank,records,today=localDay()) {
  const rank=id=>records[id].day===today?3:!records[id].right?0:
    records[id].unsure||records[id].tries>records[id].hits&&!records[id].retained?1:2
  return [...reviewIds(bank,records)].filter(id=>records[id].due<=today)
    .sort((a,b)=>rank(a)-rank(b)||records[a].due.localeCompare(records[b].due))
}
export function choicePool(bank,state,config,now=Date.now()) {
  const {mode,filter,topic,kind,unseen,level} = config
  if (mode==='case') {
    const study = bank.studies.find(s=>s.id===config.study)
    return study ? study.ids.map(id=>bank.byId[id]) : []
  }
  if (mode==='retry') return [...new Set(config.ids)].map(id=>bank.byId[id]).filter(Boolean)
  const today=localDay(now)
  if(mode==='due') return dueIds(bank,state.records,today).map(id=>bank.byId[id])
  return bank.questions.filter(q=>{
    if(mode==='saved') return state.saved.includes(q.id)
    if(mode==='missed') return state.records[q.id]?.right===false
    return !q.study && (!filter || q.th===filter || q.th.startsWith(filter+'.')) &&
      (!topic || q.t===topic) && (!kind || q.kind===kind) && (!unseen || !state.records[q.id]) &&
      (!level || (q.level||'core')===level)
  })
}

export function makeSession(bank, state, config, now = Date.now()) {
  const {mode, count, title, study} = config
  const pool = choicePool(bank,state,config,now)
  const mock = mode === 'mock'
  let questions
  if (mode==='case'||mode==='retry') {
    questions = pool
  } else if (mode==='due') {
    questions=pool.slice(0,count)
  } else if (mock) {
    const weights = [5,5,21,5,4]
    questions = shuffle(bank.domains.flatMap((d,i) => draw(pool.filter(q => q.th.startsWith(d.id+'.')), weights[i], state.records)))
  } else {
    questions = draw(pool,count,state.records)
  }
  if (!questions.length) return null
  return {title, mode, study, pathKey:config.pathKey, studyTopic:config.studyTopic, fromNotebook:config.fromNotebook,
    start:now, deadline:mock ? now+80*60*1000 : null, index:0, review:false,
    items:questions.map(q => ({id:q.id, order:shuffle(q.o.map((_,i)=>i)), selected:q.kind==='match'?q.rows.map(()=>null):[], checked:false, flagged:false}))}
}

export function grade(state, entries, bank, now = Date.now()) {
  const records = {...state.records}
  const day = localDay(now)
  // Blank exam entries earn zero on the exam but leave earlier learning records intact.
  const attempts = entries.filter(item=>item.selected.some(Number.isInteger))
  if(!attempts.length) return state
  for (const item of attempts) {
    const q = bank.byId[item.id]
    const right = isRight(q, item.selected)
    const old = records[q.id]
    // Corrections and extra drills still count as attempts. Only a successful
    // retrieval when due can extend an existing interval.
    const early = old?.right && old.due>day
    const delayed = old?.right && old.day<day && old.due<=day
    const unsure = !!item.unsure || !!(early&&old.unsure)
    const level = !right ? 0 : unsure ? 1 : early ? old.level||1 : Math.min((old?.level||0)+1,5)
    records[q.id] = {right, level, tries:(old?.tries||0)+1, hits:(old?.hits||0)+Number(right),
      firstRight:old ? old.firstRight : right,
      // Keep the difficult example available after its session ages out of history.
      example:!right||item.unsure ? {selected:item.selected,order:item.order,day} : old?.example,
      unsure,retained:right&&!unsure ? (old?.retained||0)+Number(!!delayed) : 0,
      due:right&&early&&!item.unsure ? old.due : localDay(now,[0,1,3,7,14,30][level]), day}
  }
  return {...state,records,days:{...state.days,[day]:(state.days[day]||0)+attempts.length}}
}

export function complete(state, session, bank, now = Date.now()) {
  const scored = grade(state, session.items.filter(x=>!x.checked),bank,now)
  const score = session.items.filter(item => isRight(bank.byId[item.id],item.selected)).length
  const {title,mode,study,start,items,pathKey}=session
  const result = {title,mode,study,score,items,finished:now,start,pathKey,fromNotebook:session.fromNotebook}
  const next={...scored, active:null, history:[result,...scored.history].slice(0,40)}
  if(pathKey && items.some(item=>item.selected.some(Number.isInteger))) {
    next.studyLog={...scored.studyLog,[pathKey]:{day:localDay(now),start,score,count:items.length}}
    if(session.studyTopic) next.studyLog[pathKey].topic=session.studyTopic
  }
  return next
}

// Recommend the topic with most misses. Break ties with the session's miss
// rate. On a clean run, offer a challenge in the most practiced topic.
export function followUp(bank,state,result) {
  const groups=new Map()
  const asked=new Set()
  for(const item of result.items) {
    const q=bank.byId[item.id]
    asked.add(item.id)
    if(!groups.has(q.th)) groups.set(q.th,{id:q.th,missed:0,total:0})
    const entry=groups.get(q.th)
    entry.total++
    if(!isRight(q,item.selected)) entry.missed++
  }
  const [focus]=[...groups.values()].sort((a,b)=>b.missed-a.missed ||
    b.missed/b.total-a.missed/a.total || b.total-a.total)
  const level=focus.missed?'':'challenge'
  const ids=choicePool(bank,state,{filter:focus.id,level,unseen:true})
    .filter(q=>!asked.has(q.id)).map(q=>q.id)
  return {...focus,level,ids:ids.slice(0,5)}
}

const normalize = text => text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
export function matches(text,keywords) {
  const answer = ' '+normalize(text)+' '
  return keywords.some(k=>normalize(k) && answer.includes(' '+normalize(k)+' '))
}

export function spokenChoices(text, size, ordered=false) {
  const words = normalize(text).replace(/^(?:i (?:see|think|choose)|it should be|the answer is|option|choice) /,'').split(' ')
  const tokens = [['a','ay','alpha','one','1'],['b','be','bee','bravo','two','2'],['c','see','sea','charlie','three','3'],['d','dee','delta','four','4'],['e','echo','five','5'],['f','foxtrot','six','6'],['g','golf','seven','7'],['h','hotel','eight','8']]
  if(ordered) {
    const result=words.map(w=>tokens.findIndex(aliases=>aliases.includes(w))).filter(i=>i>=0)
    return result.some(i=>i>=size)||new Set(result).size!==result.length ? [] : result
  }
  return tokens.slice(0,size).flatMap((options,i) => options.some(o=>words.includes(o)) ? [i] : [])
}
