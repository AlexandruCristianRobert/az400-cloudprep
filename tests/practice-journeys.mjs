// Paths that span views, deadlines, spoken selections and the learner's history.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {preview} from 'vite'
import {answer,button,key,stored} from './practice-helpers.mjs'
import {makeSession} from '../src/engine.mjs'
import {simulations} from '../src/practice/simulations.mjs'

const root=process.env.TEST_DIST||'dist'
const bank=JSON.parse(readFileSync(join(root,'data/bank.json'),'utf8'))
bank.byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const server=await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44185}})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
async function open() {
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',timezoneId:'Europe/Bucharest'})
  page.setDefaultTimeout(8000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
  return page
}
async function load(page,active) {
  await page.goto(base+'#/practice')
  await page.locator('.cp-cover').first().waitFor()
  await page.evaluate(({key,active})=>{
    const state=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...state,active}))
  },{key,active})
  await page.reload()
  await page.locator('.cp-resume').click()
  await page.locator('.stem').waitFor()
}
async function timing() {
  const p=await open()
  await p.clock.install({time:new Date('2026-12-17T21:40:00Z')})
  await p.goto(base+'#/practice')
  await button(p,'Start mock exam').click()
  await p.locator('.stem').waitFor()
  const {active}=await stored(p)
  const first=active.items[0]
  await answer(p,first,bank.byId[first.id])
  await button(p,'Flag for review').click()
  await p.getByText('Save & exit',{exact:true}).click()
  await p.locator('.cp-resume').waitFor()
  await p.clock.fastForward(79*60000)
  await p.reload()
  await p.locator('.cp-resume').waitFor()
  assert.equal((await stored(p)).active.deadline,active.deadline)
  await button(p,'Start practice').click()
  await button(p,'Resume session').waitFor()
  await p.clock.fastForward(70000)
  const banner=p.getByText('Time expired. Review your mock exam')
  await banner.waitFor()
  assert.equal(await p.getByRole('dialog').count(),0)
  const result=await stored(p)
  assert.equal(result.active,null)
  assert.equal(result.history[0].finished,active.deadline)
  assert.equal(result.history[0].score,1)
  assert.equal(result.days['2026-12-18'],1)
  assert.equal(Object.keys(result.records).length,1)
  assert.equal(result.history[0].items[0].flagged,true)
  await p.reload()
  await banner.click()
  await p.locator('.cp-results').waitFor()
  await p.getByLabel('Filter answers').selectOption('incomplete')
  assert.equal(await p.locator('.cp-review-item').count(),39)
  await p.getByLabel('Filter answers').selectOption('flagged')
  assert.equal(await p.locator('.cp-review-item').count(),1)
  await p.locator('.cp-review-item>summary').click()
  await button(p,'Listen to explanation').waitFor()
  await p.goBack()
  await p.locator('.cp-home').waitFor()
  assert.equal(await banner.count(),0)
  assert.equal((await stored(p)).history.length,1)
  await p.close()
  console.log('Saved mock auto-graded at its deadline across midnight, reload and a pending dialog')
}

async function speech() {
  const p=await open()
  // Supply recognition events directly without requesting microphone access.
  await p.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){window.currentRecognition=this}
      abort(){this.onend()}
    }
  })
  const ids=['cp-dock-join','cp-dock-report','cp-dock-package','cp-sky-route']
  const active=makeSession(bank,{records:{}},{mode:'retry',title:'Speech input',ids})
  await load(p,active)
  const speak=async text=>p.evaluate(transcript=>{
    window.currentRecognition.onresult({results:[[{transcript}]]})
  },text)
  for(const [i,item] of active.items.entries()) {
    const q=bank.byId[item.id]
    const transcript=q.a.map(n=>String.fromCharCode(65+item.order.indexOf(n))).join(' then ')
    await button(p,'Say letters').click()
    if(i===0) {
      await p.evaluate(()=>window.currentRecognition.onerror({error:'not-allowed'}))
      await p.getByText(/Microphone permission is off/).waitFor()
      await button(p,'Say letters').click()
      await p.locator('.option').first().click()
      await speak('B')
      assert.deepEqual((await stored(p)).active.items[i].selected,[item.order[0]])
      await button(p,'Say letters').click()
    } else if(q.kind==='sequence') {
      await speak('A A B C')
      await p.getByText(/Please say 4/).waitFor()
      assert.equal(await button(p,'Check answer').isDisabled(),true)
      await button(p,'Say letters').click()
    }
    await speak(transcript)
    await p.getByText(/Check the highlighted choices/).waitFor()
    await button(p,'Check answer').click()
    await p.locator('.feedback.correct').waitFor()
    await button(p,i===ids.length-1?'See results':'Next question').click()
  }
  await p.locator('.cp-results').waitFor()
  assert.equal((await stored(p)).history[0].score,4)
  await p.close()
  console.log('Recognition event handling across four formats including stale and invalid responses passed')
}

async function unavailableAudio() {
  const p=await open()
  await p.addInitScript(()=>{
    const NativeAudio=window.Audio
    window.Audio=class extends NativeAudio {
      constructor(){super();this.muted=true}
    }
  })
  await p.route('**/*.onnx',request=>request.abort('failed'))
  const active=makeSession(bank,{records:{}},{mode:'retry',title:'Voice unavailable',ids:['cp-dock-join']})
  const item=active.items[0]
  await load(p,active)
  await button(p,'Read aloud').click()
  await p.getByText(/load the video narrator/).waitFor()
  assert.equal(await button(p,'Read aloud').isEnabled(),true)
  assert.deepEqual((await stored(p)).active.items[0],item)
  await answer(p,item,bank.byId[item.id])
  await button(p,'Check answer').click()
  await p.locator('.feedback.correct').waitFor()
  await button(p,'See results').click()
  await p.locator('.cp-results').waitFor()
  assert.equal((await stored(p)).history[0].score,1)
  await p.close()
  console.log('A failed voice download leaves the response and manual grading usable')
}

async function rationale() {
  const p=await open()
  const attempts=bank.questions.filter(q=>q.why).flatMap(q=>q.why.flatMap((note,n)=>note?[{id:q.id,n,note}]:[]))
  const active=makeSession(bank,{records:{}},{title:'Case notes',mode:'retry',ids:attempts.map(a=>a.id)})
  const originals=new Map(active.items.map(i=>[i.id,i]))
  // Preselect a different incorrect choice per attempt in this disposable session.
  active.items=attempts.map(({id,n},i)=>{
    const original=originals.get(id)
    const offset=i%original.order.length
    const order=original.order.slice(offset).concat(original.order.slice(0,offset))
    return {...original,order,selected:[n,...bank.byId[id].a.slice(1)]}
  })
  await load(p,active)
  for(const [i,attempt] of attempts.entries()){
    const item=active.items[i]
    const letter=String.fromCharCode(65+item.order.indexOf(attempt.n))
    await button(p,'Check answer').click()
    const note=await p.locator('.cp-why').innerText()
    assert.ok(note.includes('option '+letter+' falls short'),attempt.id)
    assert.ok(note.includes(attempt.note),attempt.id)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,attempt.id)
    if(i<attempts.length-1) await button(p,'Next question').click()
  }
  await p.close()
  console.log('Verified',attempts.length,'targeted explanations in displayed option order')
}

async function study() {
  const p=await open()
  await p.goto(base+'#/study/3.4')
  await p.locator('.cp-sim-link').click()
  await p.getByText('Beat the build deadline').waitFor()
  await p.goBack()
  await p.getByRole('button',{name:/Challenge set/}).click()
  await p.locator('.stem').waitFor()
  const {active}=await stored(p)
  assert.equal(active.items.length,5)
  for(const [i,item] of active.items.entries()){
    const q=bank.byId[item.id]
    assert.equal(q.level,'challenge')
    assert.equal(q.th,'3.4')
    await answer(p,item,q,i!==1)
    await button(p,'Check answer').click()
    await button(p,i===4?'See results':'Next question').click()
  }
  await p.locator('.cp-results').waitFor()
  await button(p,'Try 5 new questions').click()
  await p.locator('.stem').waitFor()
  const state=await stored(p)
  assert.ok(state.active.items.every(i=>bank.byId[i.id].th==='3.4'&&!state.records[i.id]))
  await p.goto(base+'#/progress')
  await p.getByText('Simulations · 0 / 18 solved').waitFor()
  assert.equal(await p.locator('.cp-sim-link').count(),6)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true)
  await p.close()
  console.log('Lessons, simulations, challenge sets and fresh follow-up recommendations passed')
}

async function illustrations() {
  const p=await open()
  await p.goto(base+'#/practice/simulations')
  await button(p,'View all 6').click()
  await p.locator('.cp-cover').last().waitFor()
  assert.equal(await p.locator('.cp-cover').count(),simulations.length)
  for(const sim of simulations) {
    await p.goto(base+'#/practice/'+sim.id)
    const enlarge=button(p,'Enlarge illustration')
    await enlarge.focus()
    await p.keyboard.press('Enter')
    const dialog=p.getByRole('dialog',{name:sim.title})
    const img=dialog.getByRole('img')
    await img.waitFor()
    assert.ok(await img.getAttribute('alt'))
    assert.equal(await img.evaluate(async el=>{await el.decode();return el.naturalWidth}),1024)
    await p.keyboard.press('Escape')
    await dialog.waitFor({state:'detached'})
    assert.equal(await enlarge.evaluate(el=>document.activeElement===el),true,sim.id)
    for(const viewport of [{width:320,height:680},{width:844,height:390},{width:1280,height:850}]) {
      await p.setViewportSize(viewport)
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),viewport.width,sim.id)
    }
  }
  await p.close()
  console.log('Simulation artwork, keyboard focus return and portrait/landscape fit passed')
}

try {
  await timing()
  await speech()
  await unavailableAudio()
  await study()
  await illustrations()
  await rationale()
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
  await server.close()
}
