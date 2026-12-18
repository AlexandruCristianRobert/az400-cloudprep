// Opt-in playback of one challenge per topic, --cases, or --all [start] [end].
// The full corpus can take several hours. Use TEST_DIST to isolate a build.
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {answer,button,key,stored} from './practice-helpers.mjs'
import {makeSession} from '../src/engine.mjs'

const root=process.env.TEST_DIST||'dist'
const bank=JSON.parse(readFileSync(join(root,'data/bank.json')))
bank.byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const samples=[
  'issue-transfer','weighted-failure','api-response','multi-owner','range-read',
  'version-race','lost-results','parallel-price','stage-result','canary-phases',
  'environment-review','ignored-resources','cache-immutable','loop-index',
  'identity-reuse','vault-object','layer-control','maintenance-overlap','aggregate-filter'
]
const cases=process.argv[2]==='--cases'
const all=process.argv[2]==='--all'
const ids=all ? bank.questions.map(q=>q.id).slice(Number(process.argv[3]||0),process.argv[4]&&Number(process.argv[4]))
  : cases?bank.studies.flatMap(s=>s.ids):(process.argv.length>2?process.argv.slice(2):samples).map(name=>'cp-'+name)
if(process.argv.length===2) assert.deepEqual(ids.map(id=>bank.byId[id].th),bank.themes.map(t=>t.id))
const server=await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44181}})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage()
const errors=[]
let downloads=0
const log=(...args)=>console.log(new Date().toISOString(),...args)
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{
  if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())
  if(resp.url().endsWith('.onnx')) downloads++
})
page.setDefaultTimeout(20000)
await page.addInitScript(()=>{
  const NativeAudio=window.Audio
  window.Audio=class extends NativeAudio {
    constructor(){
      super()
      this.muted=true
      this.addEventListener('playing',()=>window.segments.push({
        name:this.src.startsWith('blob:')?'speech':this.src.split('/').pop(),
        duration:this.duration, rate:this.playbackRate
      }))
    }
  }
})
async function verify(label,expected){
  await page.evaluate(()=>{window.segments=[]})
  await button(page,label).click()
  await button(page,'Stop audio').waitFor()
  await button(page,label).waitFor({timeout:300000})
  const segments=await page.evaluate(()=>window.segments)
  assert.deepEqual(segments.map(s=>s.name),expected)
  assert.ok(segments.every(s=>Number.isFinite(s.duration)&&s.duration>0.08&&s.rate===1))
  assert.deepEqual(errors,[])
  return Math.round(segments.reduce((time,s)=>time+s.duration,0))
}
try {
  await page.goto(server.resolvedUrls.local[0]+'#/practice')
  await page.locator('.cp-cover').first().waitFor()
  const active=makeSession(bank,{records:{}},{title:'Playback check',mode:'retry',ids})
  assert.equal(active.items.length,ids.length)
  await page.evaluate(({key,active})=>{
    const state=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...state,active,rate:1}))
  },{key,active})
  await page.reload()
  await page.locator('.cp-resume').click()
  let expectedScore=0
  for(const [i,item] of active.items.entries()) {
    await page.getByText('Question '+(i+1)+' of '+ids.length,{exact:true}).waitFor()
    const q=bank.byId[item.id]
    const row=JSON.parse(readFileSync(join(root,'voice',q.th+'.json')))[q.id]
    const expected=['match','sequence'].includes(q.kind)?[]:['choose-'+q.a.length+'.mp3']
    expected.push(...row.q.map(()=>'speech'))
    for(const [index,n] of item.order.entries()){
      expected.push('option-'+String.fromCharCode(65+index)+'.mp3',...row.o[n].map(()=>'speech'))
    }
    const seconds=await verify('Read aloud',expected)
    const right=cases||all?!q.why:i%3!==0
    expectedScore+=Number(right)
    await answer(page,item,q,right)
    await button(page,'Check answer').click()
    const feedback=[(right?'correct':'incorrect')+'.mp3',...row.e.map(()=>'speech')]
    if(!right&&q.why) {
      const index=item.order.findIndex(n=>!q.a.includes(n))
      feedback.push('option-'+String.fromCharCode(65+index)+'.mp3',...row.why[item.order[index]].map(()=>'speech'))
    }
    const explanation=await verify('Listen to explanation',feedback)
    log((i+1)+'/'+ids.length,q.th,q.id,q.kind,seconds+'s question',explanation+'s explanation')
    await button(page,i===ids.length-1?'See results':'Next question').click()
  }
  await page.locator('.cp-results').waitFor()
  assert.equal((await stored(page)).history[0].score,expectedScore)
  assert.equal(downloads,1)
  assert.deepEqual(errors,[])
  log('Passed',ids.length,'questions and explanations across',new Set(ids.map(id=>bank.byId[id].kind)).size,'formats')
} finally {
  await browser.close()
  await server.close()
}
