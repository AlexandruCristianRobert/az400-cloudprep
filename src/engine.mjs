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
export const isRight = (q, selected = []) => q.a.length === selected.length && q.a.every(i => selected.includes(i))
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
export function makeSession(bank, state, config, now = Date.now()) {
  const {mode, count, filter, title} = config
  let pool = bank.questions
  if (filter) pool = pool.filter(q => q.th === filter || q.th.startsWith(filter+'.'))
  if (config.topic) pool = pool.filter(q => q.t === config.topic)
  if (mode === 'saved') pool = pool.filter(q => state.saved.includes(q.id))
  if (mode === 'missed') pool = pool.filter(q => state.records[q.id]?.right === false)
  if (mode === 'due') pool = pool.filter(q => state.records[q.id]?.due <= localDay(now))
  const mock = mode === 'mock'
  let questions
  if (mock) {
    const weights = [5,5,21,5,4]
    questions = shuffle(bank.domains.flatMap((d,i) => draw(pool.filter(q => q.th.startsWith(d.id+'.')), weights[i], state.records)))
  } else {
    questions = draw(pool,count,state.records)
  }
  if (!questions.length) return null
  return {title, mode, start:now, deadline:mock ? now+80*60*1000 : null, index:0, review:false,
    items:questions.map(q => ({id:q.id, order:shuffle(q.o.map((_,i)=>i)), selected:[], checked:false, flagged:false}))}
}

export function grade(state, entries, bank, now = Date.now()) {
  const records = {...state.records}
  const day = localDay(now)
  for (const item of entries) {
    const q = bank.byId[item.id]
    const right = isRight(q, item.selected)
    const old = records[q.id]
    const level = right ? Math.min((old?.level||0) + 1, 5) : 0
    records[q.id] = {right, level, tries:(old?.tries||0)+1, hits:(old?.hits||0)+Number(right),
      due:localDay(now,[0,1,3,7,14,30][level]), day}
  }
  return {...state,records,days:{...state.days,[day]:(state.days[day]||0)+entries.filter(e=>e.selected.length).length}}
}

export function complete(state, session, bank, now = Date.now()) {
  const scored = grade(state, session.items.filter(x=>!x.checked),bank,now)
  const score = session.items.filter(item => isRight(bank.byId[item.id],item.selected)).length
  const result = {title:session.title,mode:session.mode,score,items:session.items,finished:now,start:session.start}
  return {...scored, active:null, history:[result,...scored.history].slice(0,40)}
}

const normalize = text => text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
export function matches(text,keywords) {
  const answer = ' '+normalize(text)+' '
  return keywords.some(k=>normalize(k) && answer.includes(' '+normalize(k)+' '))
}

export function spokenChoices(text, size) {
  const words = normalize(text).replace(/^(?:i (?:see|think|choose)|it should be|the answer is|option|choice) /,'').split(' ')
  const tokens = [['a','ay','alpha','one','1'],['b','be','bee','bravo','two','2'],['c','see','sea','charlie','three','3'],['d','dee','delta','four','4'],['e','echo','five','5'],['f','foxtrot','six','6'],['g','golf','seven','7'],['h','hotel','eight','8']]
  return tokens.slice(0,size).flatMap((options,i) => options.some(o=>words.includes(o)) ? [i] : [])
}
