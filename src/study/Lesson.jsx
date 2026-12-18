import React,{useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,AudioLines,BookOpen,Check,CheckCircle2,ChevronRight,FileCode2,Lightbulb,Play,RotateCcw,SquareTerminal} from 'lucide-react'
import {Back,Inline,useApp,duration,Meter} from '../shared'
import {Read,useVoice} from '../Voice'
import {percent} from '../engine.mjs'
import {Evidence} from '../practice/Question'
import {SimulationLink} from '../practice/SimulationLink'
import {simulations} from '../practice/simulations.mjs'
import guides from '../../study/guides/index.mjs'
import exhibits from '../../study/exhibits/index.mjs'
import predictions from '../../study/predictions.mjs'
import incidents from '../../study/fieldwork/index.mjs'
import labsFor from '../../study/labs.json'
import {workshops} from './workshop/catalog.mjs'
import {labUrl,handoffs,prerequisites} from './course.mjs'
import {checkSet,labDone} from './planner.mjs'
import {changeIncident,progressOf,firstScore} from './incident.mjs'
import {NextStep} from './Plan'
import {Audit,Trace} from './Audit'

const steps=[['','Learn'],['case','Apply'],['recall','Recall'],['check','Check'],['resources','Resources']]
const page=(id,step='')=>'#/study/'+id+(step?'/'+step:'')
function focusUpdate(node) {
  if(!node) return
  node.focus({preventScroll:true})
  const box=node.getBoundingClientRect()
  if(box.top<0||box.bottom>innerHeight) node.scrollIntoView({block:'start'})
}

function Walkthrough({topic,guide}) {
  const {state,update}=useApp()
  const id=topic.id
  const list=guide.walkthrough
  const index=Math.min(list.length-1,Math.max(0,state.examples?.[id]||0))
  const step=list[index]
  const end=index===list.length-1
  const audit=id==='3.4'&&end
  const prompt=predictions[id]?.index===index?predictions[id]:null
  const guess=state.predictions?.[id]
  const pending=prompt&&guess!==-1&&!prompt.options[guess]
  const respond=n=>{
    update(s=>({predictions:{...s.predictions,[id]:n}}))
    requestAnimationFrame(()=>focusUpdate(anchor.current?.querySelector('.sp-prompt-feedback,.sp-prompt h3')))
  }
  const anchor=useRef(null)
  const move=i=>{
    update(s=>({examples:{...s.examples,[id]:i}}))
    requestAnimationFrame(()=>{
      focusUpdate(anchor.current?.querySelector('button[aria-current="step"]'))
    })
  }
  return <section className="sp-example">
    <div><small>Worked example</small><h2>{guide.question}</h2><p><Inline text={guide.principle}/></p></div>
    <div className="sp-walk" ref={anchor}>
      <ol aria-label="Worked example steps">{list.map((row,i)=><li key={row.label}>
        <button aria-current={index===i?'step':undefined} onClick={()=>move(i)}><span>{i+1}</span>{row.label}</button>
      </li>)}</ol>
      <div className="sp-board" key={index}>
        {audit?<Audit exhibit={exhibits[id][index]}/>:pending?
          <div className="sp-prompt">
            <h3 tabIndex={-1}>Predict the outcome</h3>
            <p><Inline text={prompt.question}/></p>
            {prompt.options.map((o,i)=><button key={i} className="sp-choice" onClick={()=>respond(i)}>
              <span>{String.fromCharCode(i+65)}</span><span><Inline text={o.label}/></span>
            </button>)}
          </div>:<Evidence exhibit={exhibits[id][index]}/>}
        {prompt&&!pending&&<div className="sp-prompt-feedback" role="status" tabIndex={-1}>
          <strong>{guess===-1?'Worked answer':guess===prompt.correct?'Correct':'Review your prediction'}</strong>
          <p>{guess===-1?'The answer is “'+prompt.options[prompt.correct].label+'”. ':'You chose “'+prompt.options[guess].label+'”. '}<Inline text={prompt.options[guess===-1?prompt.correct:guess].feedback}/></p>
          <button className="link" onClick={()=>respond(undefined)}><RotateCcw size={15}/>Predict again</button>
        </div>}
      </div>
      <div className="sp-reason" aria-live="polite" aria-atomic="true">
        <div key={index}>
          <small>Step {index+1} of {list.length}</small><h3>{step.label}</h3>
          {pending?<><p>Use the previous step to make a prediction, then compare it with the result.</p>
            <Evidence exhibit={exhibits[id][index-1]}/>
          </>:audit?<><p>Predict the effect of four different scan results. Look at each part of the condition before you choose.</p>
            <Evidence exhibit={exhibits[id][index-1]}/>
            <details><summary>Why validate the output?</summary><p>{step.why}</p></details>
          </>:<>
            <p><Inline text={step.action}/></p>
            <div className="sp-why"><strong>Why it works</strong><p><Inline text={step.why}/></p></div>
          </>}
        </div>
        <div className="between wrap">
          <button className="link" disabled={!index} onClick={()=>move(index-1)}><ArrowLeft size={16}/>Back</button>
          {pending?<button className="link" onClick={()=>respond(-1)}>Explain this step</button>:end?<a className="primary" href={page(id,'case')}>Try the case <ArrowRight size={16}/></a>:
           <button className="primary" onClick={()=>move(index+1)}>Next step <ArrowRight size={16}/></button>}
        </div>
      </div>
    </div>
  </section>
}

function Notes({lesson,topic}) {
  const {state,update}=useApp()
  const voice=useVoice()
  const done=state.learned.includes(topic.id)
  const toggle=()=>update({learned:done?state.learned.filter(id=>id!==topic.id):[...state.learned,topic.id]})
  return <section className="sp-notes">
    <div className="between wrap">
      <h2>Audio study notes</h2>
      <Read voice={voice} audio={{clips:[topic.id]}} label="Listen to lesson"/>
    </div>
    {voice.notice&&<p role="status">{voice.notice}</p>}
    <details><summary>Read the notes and annotated example</summary>
      <p className="lead"><Inline text={lesson.intro}/></p>
      {lesson.steps.map(step=><div key={step.title}><h3>{step.title}</h3><p><Inline text={step.body}/></p></div>)}
      <h3>{lesson.example.title}</h3>
      <pre>{lesson.example.code}</pre><p>{lesson.example.explanation}</p>
      <div className="sp-why"><strong>Watch out</strong><p>{lesson.trap}</p></div>
      <a className="link" href={lesson.source} target="_blank" rel="noreferrer">Read documentation<ArrowUpRight size={16}/></a>
    </details>
    <div className="between wrap"><div><strong>Reading progress</strong><small>Only your practice answers count toward recall.</small></div>
      <button className="secondary" onClick={toggle}><Check size={17}/>{done?'Completed · Undo':'Mark complete'}</button>
    </div>
  </section>
}

function Compare({guide}) {
  return <section className="sp-compare">
    <h2>Which one should you use?</h2>
    <p>Pick an option to see where it works and where it falls short.</p>
    {guide.comparisons.map(c=><details key={c.option}>
      <summary><Inline text={c.option}/></summary>
      <div className="sp-pair"><p><b>Use it when</b><Inline text={c.when}/></p>
        <p><b>Check the limit</b><Inline text={c.limit}/></p></div>
    </details>)}
  </section>
}

function Learn({topic,guide,lesson}) {
  const prior=prerequisites[topic.id]
  return <div className="sp-page">
    <Walkthrough topic={topic} guide={guide}/>
    <div className="sp-columns">
      <Compare guide={guide}/>
      <div className="stack">
        <Notes {...{lesson,topic}}/>
        {prior&&<a href={page(prior)} className="link">Before this lesson · {handoffs[prior]} <ChevronRight size={16}/></a>}
        <Sources guide={guide}/>
      </div>
    </div>
    <div className="between wrap"><a className="link" href={page(topic.id,'resources')}>Explore the labs <ChevronRight size={16}/></a>
      <a className="primary" href={page(topic.id,'case')}>Apply what you learned <ArrowRight size={17}/></a>
    </div>
  </div>
}

function Sources({guide}) {
  return <div className="sp-references"><h3>Technical references</h3>
    {guide.sources.map(source=><a href={source.url} className="link" key={source.url} target="_blank" rel="noreferrer">{source.name}<ArrowUpRight size={15}/></a>)}
  </div>
}

function Incident({topic}) {
  const {state,update}=useApp()
  const id=topic.id
  const work=incidents[id]
  const saved=state.fieldwork?.[id]
  const {index,correct,done,last,helped}=progressOf(work,saved)
  const step=work.steps[index]
  const [picked,pick]=useState(last)
  const heading=useRef(null)
  const response=useRef(null)
  const hint=useRef(null)
  const choices=useRef(null)
  const backToChoices=()=>focusUpdate(choices.current?.querySelector('button'))
  function act(action) {
    update(s=>({fieldwork:{...s.fieldwork,[id]:changeIncident(work,s.fieldwork?.[id],action,picked)}}))
    if(action==='advance'||action==='replay') {
      pick(null)
      requestAnimationFrame(()=>{heading.current?.focus();heading.current?.scrollIntoView({block:'start'})})
    }
    if(action==='hint') requestAnimationFrame(()=>focusUpdate(hint.current))
  }
  useEffect(()=>{if(last!==null) focusUpdate(response.current)},[index,last])
  return <div className="sp-page">
    <section className="sp-incident">
      <div className="between wrap"><small>Guided case · Decision {index+1} of {work.steps.length}</small>
        <a className="link" href={work.source} target="_blank" rel="noreferrer">Reference <ArrowUpRight size={15}/></a></div>
      <h2 ref={heading} tabIndex={-1}>{work.title}</h2><p><Inline text={work.brief}/></p>
      <Meter value={percent(index+Number(correct),work.steps.length)}/>
      <div className="sp-columns">
        <div><h3>{step.title}</h3><p><Inline text={step.task}/></p>
          {id==='3.4'?<Trace {...{step,index,picked,last}}/>:<Evidence exhibit={step.exhibit}/>}
        </div>
        <div className="sp-options">
          <div ref={choices} role="group" aria-label="Choose a response">{step.choices.map((opt,i)=>
            <button key={i} aria-pressed={picked===i} disabled={correct}
              className={'sp-choice'+(i===last?(correct?' sp-right':' sp-wrong'):'')} onClick={()=>pick(i)}>
              <span>{String.fromCharCode(i+65)}</span><span><Inline text={opt.text}/></span>
            </button>)}</div>
          {!correct&&<div className="between wrap">
            <button className="link" onClick={()=>act('hint')} disabled={!!helped[index]}><Lightbulb size={17}/>Show hint</button>
            <button className="primary" disabled={picked===null||picked===last} onClick={()=>act('submit')}>{last===null?'Check decision':'Try again'} <ArrowRight size={17}/></button>
          </div>}
          {helped[index]&&!correct&&<div ref={hint} tabIndex={-1} className="sp-hint"><Inline text={step.hint}/>
            {last===null&&<button className="link" onClick={backToChoices}>Return to choices</button>}</div>}
          <div role="status" tabIndex={-1} ref={response}>
            {last!==null&&<div className={'sp-why'+(!correct?' sp-warn':'')}>
              <strong>{correct?'That works':'What happens with '+String.fromCharCode(65+last)}</strong>
              <p><Inline text={step.choices[last].feedback}/></p>
              {!correct&&<button className="link" onClick={backToChoices}>Return to choices</button>}
              {correct&&!done&&<button className="primary" onClick={()=>act('advance')}>Next decision <ArrowRight size={17}/></button>}
            </div>}
          </div>
        </div>
      </div>
    </section>
    {done&&<section className="sp-finish">
      <CheckCircle2 size={26}/><div><h2>Case solved</h2>
      <p><Inline text={work.takeaway}/></p>
      <small>{firstScore(work,saved)} of {work.steps.length} correct on your first attempt without a hint.</small>
      <div className="buttons"><a className="primary" href={page(id,'recall')}>Recall it from memory <ArrowRight size={16}/></a>
        <button className="link" onClick={()=>act('replay')}><RotateCcw size={16}/>Try the case again</button>
        {id==='3.4'&&<a href="#/labs/yaml-pipelines/5" className="link"><SquareTerminal size={17}/>Write the two jobs yourself</a>}</div>
      </div>
    </section>}
    <a className="link" href={page(id)}><ArrowLeft size={16}/>Review the example</a>
  </div>
}

function Recall({topic,lesson}) {
  const {state,update}=useApp()
  const id=topic.id
  const voice=useVoice()
  const deck=lesson.recall
  const [cards]=useState(()=>deck.map((_,i)=>i).sort((a,b)=>(state.oral[id+'-'+a]||0)-(state.oral[id+'-'+b]||0)))
  const [index,pos]=useState(0)
  const [draft,type]=useState('')
  const [known,count]=useState(0)
  const [shown,show]=useState(false)
  const card=deck[cards[index]]
  const key=id+'-'+cards[index]
  const focus=useRef(null)
  useEffect(()=>{if(index||shown) focusUpdate(focus.current)},[index,shown])
  function advance(got) {
    voice.stop()
    update(prev=>({oral:{...prev.oral,[key]:got?Date.now():-1}}))
    if(got) count(n=>n+1)
    type('');show(false);pos(i=>i+1)
  }
  if(!card) return <section className="sp-page sp-memory">
    <h2 ref={focus} tabIndex={-1}>You recalled {known} of {deck.length} in your own words</h2>
    <p>Based on your self-check. Cards you chose to revisit appear in your <a className="link" href="#/study/review">review notebook</a> and come first in the voice coach.</p>
    <div className="row"><a className="primary" href={page(id,'check')}>Try an independent check <ArrowRight size={16}/></a>
      <a className="link" href={'#/voice/'+id}>Voice coach <AudioLines size={17}/></a></div>
  </section>
  return <section className="sp-page sp-memory">
    <div className="between wrap"><small>Recall {index+1} of {deck.length}</small>
      <Read voice={voice} audio={{clips:[key+(shown?'-answer':'-prompt')]}} label={shown?'Listen to answer':'Listen to prompt'}/></div>
    <Meter value={percent(index,deck.length)}/>
    <div aria-live="polite"><h2 ref={shown?null:focus} tabIndex={-1}><Inline text={card.prompt}/></h2></div>
    {!shown?<><label>Explain it out loud or type your answer<textarea value={draft} maxLength="1500" onChange={e=>type(e.target.value)} placeholder="What would you do, and why?"/></label>
      <div className="between wrap"><a className="link" href={'#/voice/'+id}>Use voice coach <AudioLines size={17}/></a>
        <button className="primary" onClick={()=>{voice.stop();show(true)}}>Compare with answer</button></div>
    </>:<>
      {draft&&<div className="sp-draft"><strong>Your explanation</strong><p>{draft}</p></div>}
      <div className="sp-why" tabIndex={-1} ref={focus} role="status"><strong>Model answer</strong><p><Inline text={card.answer}/></p></div>
      <div className="row"><button className="secondary" onClick={()=>advance(false)}>Revisit later</button>
        <button className="primary" onClick={()=>advance(true)}>I recalled it <Check size={17}/></button></div>
    </>}
    {voice.notice&&<p role="status">{voice.notice}</p>}
    <small>Self-assessment only. The text you type here is discarded when you leave this card.</small>
  </section>
}

function CheckLesson({topic,guide}) {
  const {bank,state,start}=useApp()
  const id=topic.id
  const config=checkSet(bank,state,id,guide.transfer)
  const fresh=config.ids.filter(q=>!state.records[q]).length
  const result=state.studyLog?.[config.pathKey]
  const incident=state.fieldwork?.[id]
  const history=state.history.find(r=>r.start===result?.start)
  return <div className="sp-page sp-memory">
    <h2>{result?'Your latest check':'Can you apply this without a hint?'}</h2>
    {result&&<div className="sp-why"><strong>{result.score} of {result.count} correct</strong>
      <p>{result.score===result.count?'Try a new context or check again on another day.':'Identify which constraint you missed before trying a new question.'}</p>
      {history&&<a href={'#/result/'+history.start} className="link">Review explanations <ChevronRight size={15}/></a>}
    </div>}
    <p>Answer three questions on this topic. {fresh===3?'All three are new to you.':fresh+' new and '+(3-fresh)+' seen before.'} Explain the deciding clue to yourself before checking each answer.</p>
    <div className="row"><button className="primary" onClick={()=>start(config)}>Start independent check <ArrowRight size={16}/></button>
      <a className="link" href={page(id,'case')}>{incident?.solved?'Revisit case':'Try the guided case'}</a></div>
    <small>Solving the case and completing a check finishes this lesson’s assignment. See your accuracy and delayed recall separately in My progress.</small>
    {result&&<NextStep/>}
  </div>
}

function PracticeLinks({topic}) {
  const {start}=useApp()
  return <section className="sp-practice">
    <h3>Keep practicing</h3>
    {simulations.filter(s=>s.theme===topic.id).map(sim=><SimulationLink key={sim.id} sim={sim}/>)}
    {[false,true].map(challenge=><button key={String(challenge)} className="line" onClick={()=>start({title:topic.name+(challenge?' · Challenge':''),filter:topic.id,mode:'quiz',level:challenge?'challenge':'core',count:challenge?5:10})}>
      <BookOpen size={19}/><span>{challenge?'Challenge set':'Practice questions'}<small>{challenge?'5 decisions using real-world scenarios':'10 core questions with explanations'}</small></span><ChevronRight/></button>)}
  </section>
}

function Resources({topic,guide}) {
  const {bank,labs}=useApp()
  const clips=bank.clips.filter(c=>c.theme===topic.id)
  return <div className="sp-page sp-columns"><div>
    <h2>Focused labs</h2><p>Go straight to the relevant module. Solve an exercise to count it toward your plan.</p>
    {labsFor[topic.id].map(t=><a key={t.title} href={labUrl(t)} className="line">
      {labDone(labs,t)?<CheckCircle2 className="green" size={18}/>:<SquareTerminal size={18}/>}
      <span>{t.title}<small>{t.exercises.length} {t.exercises.length===1?'exercise':'exercises'} · Module {t.index+1}</small></span><ChevronRight/></a>)}
    <a className="link" href={'#/labs/'+topic.slug}>Open full lab <ArrowRight size={16}/></a>
    <div className="sp-links">{workshops.filter(w=>w.theme===topic.id).map(w=><a key={w.id} className="line" href={'#/study/workshop/'+w.id}>
      <FileCode2 size={18}/><span>{w.title}<small>Workshop · {w.minutes} min</small></span><ChevronRight/></a>)}</div>
  </div><div className="stack">
    <div><h2>Watch and listen</h2>
      {clips.map(c=><a key={c.id} className="line" href={'#/media/'+c.id}><Play size={18}/><span>{c.title}<small>Video and audio · {duration(c.duration)}</small></span><ChevronRight/></a>)}
      <a className="line" href={'#/voice/'+topic.id}><AudioLines size={18}/><span>Voice practice</span><ChevronRight/></a>
    </div>
    <Sources guide={guide}/>
  </div></div>
}

export default function Lesson({topic}) {
  const {bank,detail,state}=useApp()
  const lesson=bank.lessons[topic.id]
  const active=steps.find(([p])=>p===detail)?.[0]||''
  const Page=({'':Learn,case:Incident,recall:Recall,check:CheckLesson,resources:Resources})[active]
  return <div className="sp-lesson stack">
    <div className="between wrap">
      <Back to="study">Study path</Back>
      <a href={'#/study/'+topic.domain} className="link">{topic.id} · {topic.name}</a>
    </div>
    <h2>{lesson.title}</h2>
    <div className="sp-tabs" aria-label="Lesson sections">
      {steps.map(([path,label],i)=><a key={path} href={page(topic.id,path)} aria-current={path===active?'page':undefined}>
        <span>{i+1}</span>{label}{(path==='case'&&state.fieldwork?.[topic.id]?.solved||path==='check'&&state.studyLog?.['check:'+topic.id])&&<Check size={14} aria-label="Complete"/>}
      </a>)}
    </div>
    <Page {...{topic,lesson,guide:guides[topic.id]}}/>
    {(active===''||active==='resources')&&<PracticeLinks topic={topic}/>}
  </div>
}
