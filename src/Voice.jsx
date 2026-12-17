import React,{useEffect,useRef,useState} from 'react'
import {Mic,Volume2,Square,AudioLines,ArrowRight,RotateCcw,Check,BookOpen} from 'lucide-react'
import {Filter,useApp} from './shared'
import {shuffle,matches} from './engine.mjs'
import {createNarrator} from './narrator'

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
const cardAudio = (card,field) => ({clips:[card.key+'-'+field]})
export function useVoice() {
  const {state} = useApp()
  const [speaking,say] = useState(false)
  const [listening,listen] = useState(false)
  const [notice,report] = useState('')
  const recognizer = useRef()
  const narrator = useRef()
  const token = useRef(0)
  function stop() {
    token.current++
    narrator.current?.cancel()
    recognizer.current?.abort()
    recognizer.current = null
    say(false); listen(false); report('')
  }
  useEffect(()=>()=>{token.current++;narrator.current?.dispose();recognizer.current?.abort()},[])
  function speak(audio) {
    stop()
    narrator.current ??= createNarrator({say,report})
    narrator.current.play(audio,state.rate)
  }
  function hear(callback) {
    stop()
    if (!Recognition) return report('Speech recognition is unavailable. Use the keyboard or try Chrome or Edge.')
    const id = token.current
    try {
      const r = recognizer.current = new Recognition()
      r.lang='en-US'
      r.maxAlternatives=1
      r.onresult = e => {
        if(id!==token.current) return
        recognizer.current=null
        listen(false);callback(e.results[0][0].transcript)
      }
      r.onerror = e => {
        if(id===token.current) {
          listen(false)
          report(e.error==='not-allowed'?'Microphone permission is off. Allow it in your browser or answer manually.':'Couldn’t hear an answer. Try again or answer manually.')
        }
      }
      r.onend=()=>{if(id===token.current) listen(false)}
      r.start(); listen(true)
    } catch {report('Microphone unavailable. Answer manually.')}
  }
  return {speaking,listening,notice,stop,speak,hear}
}

export function Read({voice,audio,label='Read aloud'}) {
  return <button type="button" className="secondary" onClick={()=>voice.speaking?voice.stop():voice.speak(audio)}>{voice.speaking?<Square size={16}/>:<Volume2 size={18}/>}{voice.speaking?'Stop audio':label}</button>
}
export function Dictate({voice,receive,label='Speak answer'}) {
  return <button className={'secondary '+(voice.listening?'listening':'')} type="button" onClick={()=>voice.listening?voice.stop():voice.hear(receive)}><Mic size={18}/>{voice.listening?'Listening… Stop':label}</button>
}
export function Voice() {
  const {bank,state,sub,update} = useApp()
  const [filter,setFilter] = useState(bank.topics[sub]?sub:'')
  const [cards,queue] = useState([])
  const [index,pos] = useState(0)
  const [answer,type] = useState('')
  const [feedback,reveal] = useState('')
  const [known,count] = useState(0)
  const voice = useVoice()
  const card = cards[index]
  const available = Object.values(bank.lessons).filter(l=>!filter||l.theme===filter||l.theme.startsWith(filter+'.')).flatMap(l=>l.recall.map((item,i)=>({...item,key:l.theme+'-'+i,theme:l.theme})))
  function begin() {
    const next = shuffle(available).sort((a,b)=>(state.oral[a.key]||0)-(state.oral[b.key]||0)).slice(0,5)
    queue(next);pos(0);count(0);type('');reveal('')
    voice.speak(cardAudio(next[0],'prompt'))
  }
  function check(text) {
    type(text)
    const cue = !text ? 'reveal' : matches(text,card.keywords) ? 'matched' : 'compare'
    reveal({matched:'I heard a key idea.',compare:'Check your reasoning against the model answer.',reveal:'Here’s one way to answer.'}[cue])
    voice.speak({clips:[cue,card.key+'-answer']})
  }
  function advance(gotIt) {
    voice.stop()
    update({oral:{...state.oral,[card.key]:gotIt?Date.now():-1}})
    if(gotIt) count(known+1)
    type('');reveal('');pos(index+1)
    if (cards[index+1]) voice.speak(cardAudio(cards[index+1],'prompt'))
  }
  return <div className="narrow stack">
    <section className="panel pad coach">
      <div className={'orb '+(voice.speaking||voice.listening?'active':'')}><AudioLines size={42}/></div>
      {!cards.length ? <>
        <h2>Explain it out loud</h2>
        <p>Listen to a short question and answer in your own words. Compare your reasoning with a model answer, then choose what to revisit.</p>
        <Filter value={filter} change={setFilter} topics/>
        <button className="primary" onClick={begin}>Start voice session <ArrowRight size={18}/></button>
        <small>{Math.min(5,available.length)} prompts · {available.length} available</small>
      </> : !card ? <>
        <h2>{known} of {cards.length} marked understood</h2>
        <p>Prompts you chose to revisit come first next time.</p>
        <div className="row"><button className="primary" onClick={begin}><RotateCcw size={17}/>Practice again</button><button className="secondary" onClick={()=>queue([])}>Change topic</button></div>
      </> : <>
        <small>{index+1} of {cards.length} · {bank.topics[card.theme].name}</small>
        <h2>{card.prompt}</h2>
        <div className="row"><Read voice={voice} audio={cardAudio(card,feedback?'answer':'prompt')} label="Listen again"/>{!feedback && <Dictate voice={voice} receive={check}/>}</div>
        {!feedback ? <>
          <textarea aria-label="Your answer" placeholder="Or type your answer here…" value={answer} onChange={e=>type(e.target.value)}/>
          <div className="row"><button className="primary" disabled={!answer.trim()} onClick={()=>check(answer.trim())}>Check answer</button><button className="link" onClick={()=>check('')}>Reveal answer</button></div>
        </> : <>
          {answer && <p>You said “{answer}”</p>}
          <div className="feedback"><h3>{feedback}</h3><p>{card.answer}</p><a className="link" href={'#/study/'+card.theme}><BookOpen size={16}/>Open lesson</a></div>
          <div className="row"><button className="secondary" onClick={()=>advance(false)}>Revisit later</button><button className="primary" onClick={()=>advance(true)}><Check size={17}/>Got it</button></div>
        </>}
        <button className="link" onClick={()=>{voice.stop();queue([])}}>End session</button>
      </>}
      {voice.notice&&<p role="status">{voice.notice}</p>}
    </section>
    <small>Practice in English. Speech recognition checks for keywords and can miss valid answers. You assess your own understanding. Your browser may process microphone audio online. You can also type every answer.</small>
  </div>
}
