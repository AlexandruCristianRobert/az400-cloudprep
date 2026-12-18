import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

// Use HTTP even locally so Chrome can stream the WASM and ONNX files.
const server=process.env.TEST_SITE ? null : await preview({
  base:'/az400-cloudprep/',preview:{host:'127.0.0.1',port:44122}
})
const base=process.env.TEST_SITE || server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage()
const errors=[]
let modelDownloads=0
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{
  if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())
  if(resp.url().endsWith('.onnx')) modelDownloads++
})
page.setDefaultTimeout(15000)
await page.addInitScript(()=>{
  window.played=[]
  // Observe actual browser decoding without playing audio through the speakers.
  const NativeAudio=window.Audio
  window.Audio=class extends NativeAudio {
    constructor(){
      super()
      this.muted=true
      window.player=this
      this.addEventListener('playing',()=>{
        window.played.push({src:this.src,rate:this.playbackRate,duration:this.duration})
      })
    }
  }
  if(window.speechSynthesis) window.speechSynthesis.speak=()=>{throw new Error('Unexpected browser voice')}
})
const click=name=>page.getByRole('button',{name,exact:true}).click()
const waitForClip=part=>page.waitForFunction(
  part=>window.played.some(entry=>entry.src.includes(part)),part,{timeout:90000}
)
const reset=()=>page.evaluate(()=>{window.played=[]})
const paused=()=>page.evaluate(()=>window.player.paused)
try {
  await page.goto(base+'#/settings')
  if(server) {
    const files=readdirSync('dist/voice').filter(name=>name.endsWith('.mp3'))
    const duration=await page.evaluate(async files=>{
      const context=new OfflineAudioContext(1,1,24000)
      let totalSeconds=0
      for (const name of files) {
        const res=await fetch('./voice/'+name)
        const buffer=await context.decodeAudioData(await res.arrayBuffer())
        const min=/^\d\.\d\.mp3$/.test(name)?25:.3
        if(buffer.duration<min || !buffer.getChannelData(0).some(sample=>Math.abs(sample)>.03)) {
          throw new Error('Empty or short audio in '+name)
        }
        totalSeconds+=buffer.duration
      }
      return totalSeconds
    },files)
    console.log('Decoded',files.length,'recordings with',Math.round(duration),'seconds of audio.')
  }
  await page.getByLabel('Narration speed').selectOption('1.25')
  await click('Save changes')
  await page.goto(base+'#/study/1.1')
  await click('Listen to lesson')
  await waitForClip('/1.1.mp3')
  assert.equal(await page.evaluate(()=>window.played[0].rate),1.25)
  await click('Stop audio')
  assert.ok(await paused())
  await page.goto(base+'#/voice/1.1')
  await click('Start voice session')
  await waitForClip('-prompt.mp3')
  const prompt = await page.evaluate(()=>window.played.at(-1).src)
  await click('Reveal answer')
  await waitForClip('/reveal.mp3')
  await waitForClip(prompt.replace('-prompt.mp3','-answer.mp3'))
  await click('End session')
  assert.ok(await paused())
  assert.equal(modelDownloads,0)
  console.log('Heart lesson, coach prompt, feedback, answer, speed and stop passed')

  await page.goto(base)
  await click('Start practice')
  await page.locator('.stem').waitFor()
  // Fix one short question and a known shuffle in this disposable context.
  await page.evaluate(()=>{
    const key='cloudprep.az400.v2'
    const state=JSON.parse(localStorage.getItem(key))
    Object.assign(state.active.items[0],{id:'cp-param-min',selected:[],order:[3,2,1,0]})
    localStorage.setItem(key,JSON.stringify(state))
  })
  await page.reload()
  await click('Read aloud')
  await waitForClip('/choose-1.mp3')
  await waitForClip('blob:')
  await page.getByRole('button',{name:'Read aloud',exact:true}).waitFor({timeout:150000})
  const played=await page.evaluate(()=>window.played)
  assert.ok(played.every(clip=>clip.duration>.1&&clip.rate===1.25))
  const row=JSON.parse(readFileSync('public/voice/3.9.json','utf8'))['cp-param-min']
  const expected=['choose-1.mp3',...row.q.map(()=>'speech')]
  for(const [index,n] of [3,2,1,0].entries()) {
    expected.push('option-'+String.fromCharCode(65+index)+'.mp3',...row.o[n].map(()=>'speech'))
  }
  assert.deepEqual(played.map(c=>c.src.startsWith('blob:')?'speech':c.src.split('/').pop()),expected)
  await reset()
  await click('Read aloud')
  await waitForClip('blob:')
  await click('Stop audio')
  await reset()
  await page.locator('.option').nth(3).click()
  await click('Check answer')
  await click('Listen to explanation')
  await waitForClip('/correct.mp3')
  await waitForClip('blob:')
  await click('Next question')
  await page.waitForTimeout(500)
  assert.ok(await paused())
  assert.equal(modelDownloads,1)
  assert.deepEqual(errors,[])
  console.log('Quiz narration, all option labels, replay, explanation and navigation passed')
} finally {
  await browser.close()
  await server?.close()
}
