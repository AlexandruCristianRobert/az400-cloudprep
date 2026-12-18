import {localDay,dueIds} from '../engine.mjs'
import {units,finish,examDay,openDay,diagnostic,handoffs,ms,themes,labUrl,writing} from './course.mjs'
import labTargets from '../../study/labs.json' with {type:'json'}
import {reviewList} from '../practice/debrief.mjs'

export const launchDate='2026-12-31'
export const lastDate='2027-01-31'
export const budgets=[30,45,60,90,120,150,180,210,240]
const valid=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
export const dayDiff=(date,from)=>(Date.parse(date)-Date.parse(from))/86400000
export const shift=(day,n)=>localDay(day+'T12:00:00',n)
export function minutes(n) {
  return n<60?n+' min':Math.floor(n/60)+'h'+(n%60?' '+n%60+'m':'')
}
export const shortDate=day=>new Date(day+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})

export function initializePlan(state,today=localDay()) {
  const {plan}=state
  // The December sprint is an editable default for the current study window.
  // Never bring it back after removal or replace someone's existing target.
  const sprint=!plan&&!state.exam&&today>='2026-12-18'&&today<=launchDate
  const exam=valid(state.exam)?state.exam:sprint?launchDate:''
  const since=valid(plan?.since)&&plan.since<=today?plan.since:today
  return {...state,exam,plan:{since,minutes:budgets.includes(plan?.minutes)?plan.minutes:180,
    focus:plan?.focus==='balanced'?'balanced':'pipelines'}}
}

// Distances use ISO civil days, not the elapsed hours between two local midnights.
export function calendar(state,today=localDay()) {
  const {plan,exam}=initializePlan(state,today)
  const left=exam?dayDiff(exam,today):null
  const status=left===null?'open':left===0?'exam':left<0?'past':'active'
  if(status==='exam'||status==='past') {
    const day={...(status==='exam'?examDay:openDay),date:today,index:0}
    return {days:[day],today:day,left,status}
  }
  const elapsed=dayDiff(today,plan.since)
  const since=!exam&&elapsed>=13?shift(plan.since,Math.floor(elapsed/13)*13):plan.since
  const size=exam?dayDiff(exam,since):13
  const extras= size>=12?3:size>=7?2:size>=4?1:0
  const learning=size-extras
  // On shorter schedules combine adjacent topics. The daily task budget still applies.
  const order=plan.focus==='pipelines'?units:[units[0],units[6],units[1],units[5],units[2],units[7],units[3],units[9],units[4],units[8]]
  const days=[]
  for(let i=0;i<learning;i++) {
    const first=learning>=order.length?i:Math.floor(i*order.length/learning)
    const group=order.slice(first,learning>=order.length?i+1:Math.floor((i+1)*order.length/learning))
    const revisit=themes[(i-order.length)%themes.length]
    const primary=group[0]||{...finish[1],id:'revisit',title:handoffs[revisit],topics:[revisit]}
    const topics=group.length?group.flatMap(u=>u.topics):primary.topics
    days.push({...primary,topics,extra:group.slice(1).map(u=>u.title)})
  }
  if(extras===3) days.push(...finish)
  if(extras===2) days.push(finish[0],finish[2])
  if(extras===1) days.push(finish[2])
  const list=days.map((d,i)=>({...d,index:i,date:shift(since,i)}))
  return {days:list,today:list.find(d=>d.date===today),left,status}
}

export function evidence(bank,state) {
  return Object.fromEntries(themes.map(id=>{
    const rows=bank.questions.filter(q=>q.th===id).map(q=>state.records[q.id]).filter(Boolean)
    const wrong=rows.filter(r=>!r.right).length
    const repaired=rows.filter(r=>r.right&&r.tries>r.hits&&!r.retained&&!r.unsure).length
    const unsure=rows.filter(r=>r.right&&r.unsure).length
    const retained=rows.filter(r=>r.retained>0&&r.right).length
    const check=state.studyLog?.['check:'+id]
    const incident=state.fieldwork?.[id]
    return [id,{id,seen:rows.length,retained,wrong,repaired,unsure,check,incident,
      ready:!!incident?.solved&&!!check,read:state.learned.includes(id)}]
  }))
}

export function priorities(bank,state) {
  const weighted=row=>row.wrong+row.repaired*.4+row.unsure*.7+(row.check&&row.check.score<row.check.count?0.25:0)
  return Object.values(evidence(bank,state)).sort((a,b)=>weighted(b)-weighted(a)||a.retained-b.retained||a.seen-b.seen)
}

export function queue(bank,state,today=localDay()) {
  return dueIds(bank,state.records,today)
}

// Draw from fixed study questions first. Rotate to fresh variants after prior exposure.
// Never pull a case question out of its case for a fresh set.
export function focusedIds(bank,state,topic,count,preferred=[]) {
  const pool=bank.questions.filter(q=>!q.study&&q.th===topic).map(q=>q.id)
  const order=[...new Set([...preferred.filter(id=>pool.includes(id)),...pool])]
  const due=id=>state.records[id]?.due||''
  return order.sort((a,b)=>due(a).localeCompare(due(b))).slice(0,count)
}
export function mixed(bank,state,n=10,initial=false,today=localDay()) {
  const pattern=['3','2','3','4','1','3','5','3','4','3','2','3','1','3','3','5','3','2','1','3']
  const due=id=>state.records[id]?.due||''
  const ordered=[...new Set([...(initial?diagnostic:[]),...bank.questions.filter(q=>!q.study).map(q=>q.id)])]
    .filter(id=>bank.byId[id]).sort((a,b)=>due(a).localeCompare(due(b)))
  const review=initial?[]:queue(bank,state,today).filter(id=>state.records[id].day<today&&!bank.byId[id].study)
  const ids=[]
  for(let i=0;i<n;i++) {
    const domain=pattern[i%pattern.length]
    const fits=id=>bank.byId[id].th.startsWith(domain+'.')&&!ids.includes(id)
    const pick=(i%5<3&&review.find(fits))||ordered.find(fits)
    if(pick) ids.push(pick)
  }
  return ids
}

const reviewSet=(title,ids,pathKey)=>({mode:'retry',title,ids,pathKey})
export const checkSet=(bank,state,topic,preferred)=>reviewSet(handoffs[topic]+' · Independent check',focusedIds(bank,state,topic,3,preferred),'check:'+topic)
export const labDone=(labs,lab)=>lab.exercises.some(id=>labs.find(l=>l.slug===lab.slug)?.completed?.includes(id))

// Keep the same catch-up assignment and review set during the day, even
// after the learner completes them. This also makes calendar history stable.
export function dayAssignments(bank,state,schedule) {
  const {date,topics,index}=schedule.today
  const data=evidence(bank,state)
  const carry=schedule.days.slice(0,index).flatMap(d=>d.topics).find(t=>!data[t].ready&&!topics.includes(t))
  const due=queue(bank,state,date).filter(id=>state.records[id].day<date).slice(0,12)
  return {due,carry}
}

// Find stopping points near the ends of hour-long blocks. Keep consecutive
// workshops together when possible. A timed mock occupies its own block.
export function studyBlocks(tasks) {
  const blocks=[]
  const rest=tasks.slice()
  function take(n) {
    const items=rest.splice(0,n)
    blocks.push({tasks:items,time:items.reduce((sum,t)=>sum+t.time,0),
      finished:items.filter(t=>t.done).length})
  }
  if(rest[0]?.kind==='mock') take(1)
  let time=rest.reduce((sum,t)=>sum+t.time,0)
  let count=Math.min(rest.length,Math.ceil(time/60))
  while(count>1) {
    let best=Infinity,split=1,used=0
    for(let i=1;i<=rest.length-count+1;i++) {
      used+=rest[i-1].time
      const separate=rest[i-1].kind==='workshop'&&rest[i].kind==='workshop'
      const cost=Math.abs(time/count-used)+(separate?16:0)
      if(cost<best) {best=cost;split=i}
    }
    take(split)
    time-=blocks.at(-1).time
    count--
  }
  if(rest.length) take(rest.length)
  return blocks
}

// Plan the day's essentials before offering extensions. Completion comes from
// actual learner actions, so following a link alone never finishes a task.
export function agenda({bank,state,labs=[],workshops=[],simulations=[]},schedule,day=schedule.today) {
  const {date,id:unit}=day
  const log=state.studyLog||{}
  const activities=[]
  const override=state.dailyMinutes?.[date]
  const available=budgets.includes(override)?override:state.plan.minutes
  const budget=Math.min(available,unit==='final'?45:unit==='exam'?10:Infinity)
  const studyTime=budget-5*(Math.ceil(budget/60)-1)
  const add=task=>{if(task) activities.push(task)}
  const data=evidence(bank,state)
  const ahead=day.index>schedule.today.index
  const assigned=state.assignments?.[date]||(day.date===schedule.today.date?dayAssignments(bank,state,schedule):{})
  const countDue=budget<90?4:budget<150||unit==='final'?8:12
  const due=(assigned.due||[]).filter(id=>bank.byId[id]).slice(0,countDue)
  const weakest=priorities(bank,state)[0]
  const dayKey=kind=>kind+':'+date
  const daily=(key,title,description,time,ids)=>({
    key:dayKey(key),title,description,time,kind:'practice',done:!!log[dayKey(key)],
    session:reviewSet(title,ids,dayKey(key))})
  const reviewKey=dayKey('review')
  const baseline=day.index===0&&unit!=='exam'&&unit!=='open'
  if(baseline) {
    const n=log[dayKey('baseline')]?.count||(budget>=60?10:budget===30?3:5)
    add(daily('baseline','Find your starting point',n+' decisions'+(n>5?' across all five domains':'')+'. Use the explanations to find what needs work.',n*2,mixed(bank,state,n,true,date)))
  }
  if(unit==='mock'&&budget>=90) {
    const key=dayKey('mock')
    add({key,title:'Take the timed mock',description:'40 questions in 80 minutes. Flag guesses and review before submitting.',time:80,kind:'mock',done:!!log[key],
      session:{mode:'mock',title:'Mock exam',pathKey:key}})
    const result=state.history.find(r=>r.pathKey===key)
    if(result&&log[key]&&reviewList(bank,result).length) add({key:dayKey('debrief'),title:'Explain your misses and flags',time:20,kind:'reflect',href:'#/result/'+result.start+'/review',
      description:'Compare your reasoning with each explanation. Save the rules you want to recall.',done:!!log[dayKey('debrief')]})
  }
  if(unit!=='exam'&&(due.length||log[reviewKey]||ahead)) {
    const n=log[reviewKey]?.count||due.length
    add(daily('review','Recall earlier decisions',ahead?'Due items will appear here on the day.':n+' previous '+(n===1?'question':'questions')+'. Revisit earlier mistakes first.',(n||6)*2,due))
  }
  function lesson(topic) {
    const {incident,check}=data[topic]
    const resume=incident?.solved&&!check
    return {key:'topic:'+topic,topic,kind:'lesson',title:handoffs[topic],time:24,done:data[topic].ready,check,
      href:'#/study/'+topic+(resume?'/check':incident&&!incident.solved?'/case':''),
      description:resume?'Finish the independent check.':bank.lessons[topic].title+'. Work through a case and test yourself.'}
  }
  const focus=day.topics[0]||weakest.id
  if(day.topics.length) add(lesson(focus))
  function workshop(id) {
    const w=workshops.find(w=>w.id===id)
    return w&&{key:'workshop:'+id,title:w.title,description:w.description,topic:w.theme,kind:'workshop',
      time:w.minutes,done:!!state.workshops?.[id]?.solved,href:'#/study/workshop/'+id}
  }
  const ids=day.workshops||[]
  add(workshop(ids[0]))
  for(const topic of day.topics.slice(1)) add(lesson(topic))
  for(const id of ids.slice(1)) add(workshop(id))
  if(writing[unit]) {
    const [id,title,description]=writing[unit]
    add({key:'workshop:write-'+id,title,description:'Write a condition. '+description,topic:'3.4',kind:'workshop',
      time:10,done:!!state.workshops?.['write-'+id]?.solved,href:'#/study/write/'+id})
  }
  if(unit==='exam') {
    add({key:'details',kind:'outside',title:'Check exam instructions',description:'Use your booking confirmation for your time and check-in details.',href:ms.exam,time:5})
  } else {
    if(unit!=='final') {
      const key=dayKey('target')
      const topic=log[key]?.topic||weakest.id
      const missed=data[topic].wrong
      const n=log[key]?.count||(budget>=90?5:3)
      const earlier=queue(bank,state,date).filter(id=>bank.byId[id].th===topic&&state.records[id].day<date).slice(0,Math.floor(n/2))
      const items=[...new Set([...earlier,...focusedIds(bank,state,topic,n)])].slice(0,n)
      const awaiting=baseline&&!log[dayKey('baseline')]&&!log[key]
      const task=daily('target',missed?'Target a weak spot':'Strengthen a topic',awaiting?'The diagnostic will help choose these '+n+' questions.':handoffs[topic]+'. '+(missed&&!log[key]?missed+' recent '+(missed===1?'miss':'misses')+'. ':'')+'Try '+n+' related decisions.',n*2,items)
      add({...task,topic,session:{...task.session,studyTopic:topic}})
    }
    const behind=assigned.carry
    if(behind&&unit!=='final'&&unit!=='mock') add({...lesson(behind),carry:true,description:'From an earlier day. Finish the case and independent check.'})
    if(day.simulation) {
      const sim=simulations.find(s=>s.id===day.simulation)
      if(sim) add({key:'sim:'+sim.id,title:sim.title,kind:'sim',time:18,href:'#/practice/'+sim.id,topic:sim.theme,
        description:sim.focus+'. Solve three interactive challenges.',done:sim.levels.every((_,i)=>state.simulations?.[sim.id]?.[i]?.solved)})
    }
    if(day.incident) {
      const study=bank.caseById[day.incident]
      add({key:'case:'+study.id,title:study.title,kind:'case',time:18,description:'Connect six decisions in one incident.',done:!!log['case:'+study.id]||state.history.some(h=>h.study===study.id),
        session:{title:study.title,study:study.id,mode:'case',pathKey:'case:'+study.id}})
    }
    if(unit==='repair') add({key:'assessment',kind:'outside',title:'Try Microsoft’s practice assessment',description:'Use AI Skills Navigator. Sign-in required. Allow extra time if needed.',time:60,href:ms.assessment})
    if(unit==='final') add({key:'demo',kind:'outside',title:'Explore the exam sandbox',description:'Try the navigation. Check the appointment time and your test-day requirements.',time:10,href:ms.demo})
    if(day.topics.length) {
      const target=labTargets[focus][unit==='yaml'?1:0]
      add({key:'lab:'+target.slug+':'+target.index,title:target.title,topic:focus,kind:'lab',time:15,
        description:'Solve one exercise in this lab module.',done:labDone(labs,target),href:labUrl(target)})
    }
    const count=log[dayKey('mixed')]?.count||(unit==='final'?6:budget>=120?15:5)
    if(unit!=='mock'||budget<90) add(daily('mixed','Mix the exam domains','Switch topics across '+count+' decisions. Look for the constraint that changes the answer.',count*2,mixed(bank,state,count,false,date)))
    if(day.topics.length) {
      const selected=state.plan.focus==='pipelines'&&!focus.startsWith('3.')?['3.4','3.5','3.6'][day.index%3]:focus
      const key=dayKey('deep')+':'+selected
      const title=handoffs[selected]+' · Extra practice'
      add({key,kind:'practice',time:18,title,description:'Work through five harder scenarios with feedback.',topic:selected,done:!!log[key],
        session:{title,filter:selected,mode:'quiz',level:'challenge',count:5,pathKey:key}})
    }
  }
  // Preserve the main activity even if an earlier review would crowd it out.
  const anchor=activities.find(t=>t.kind==='mock'||t.kind==='lesson'&&!t.carry)
  let total=0, reserve=anchor?.time||0
  const tasks=[],optional=[]
  for(const task of activities) {
    if(task.kind==='outside') task.done=!!log[task.key]
    if(task.key===reviewKey&&(ahead||!due.length)) task.preview=true
    if(task===anchor) reserve=0
    if(total+task.time+reserve<=studyTime) {tasks.push(task);total+=task.time}
    else optional.push(task)
  }
  const next=tasks.find(t=>!t.done&&!t.preview)
  const blocks=studyBlocks(tasks)
  const elapsed=total+5*Math.max(0,blocks.length-1)
  return {tasks,optional,next,total,blocks,elapsed,budget,finished:tasks.filter(t=>t.done).length}
}
