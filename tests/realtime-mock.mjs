// Opt-in endurance check. Uses a real wall clock and a disposable Chrome profile.
// Run after building. Set TEST_DIST for an isolated copy during development.
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {setTimeout as delay} from 'node:timers/promises'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {answer,button,stored} from './practice-helpers.mjs'

const root=process.env.TEST_DIST||'dist'
const bank=JSON.parse(readFileSync(join(root,'data/bank.json')))
const byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const server=await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44179}})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage()
const errors=[]
const log=(...args)=>console.log(new Date().toISOString(),...args)
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
page.setDefaultTimeout(20000)
const click=name=>button(page,name).click()
const until=async time=>{while(Date.now()<time) await delay(time-Date.now())}
await page.addInitScript(()=>{
  const NativeAudio=window.Audio
  window.Audio=class extends NativeAudio {
    constructor(){
      super()
      this.muted=true
      window.player=this
      this.addEventListener('playing',()=>window.segments.push(this.src))
    }
  }
})
try {
  await page.goto(server.resolvedUrls.local[0]+'#/practice')
  await click('Start mock exam')
  await page.locator('.stem').waitFor()
  const {active:exam}=await stored(page)
  assert.equal(exam.items.length,40)
  assert.equal(exam.deadline-exam.start,4800000)
  log('Mock started, due',new Date(exam.deadline).toISOString())
  let count=0
  for(const [i,item] of exam.items.entries()) {
    // Budget 110 s per item and leave the remaining 400 s for review.
    await until(exam.start+i*110000)
    if(i===10||i===30) await page.reload()
    await page.getByText('Question '+(i+1)+' of 40',{exact:true}).waitFor()
    const [min,sec]=(await page.getByRole('timer').innerText()).split(':').map(Number)
    assert.ok(Math.abs((exam.deadline-Date.now())/1000-(min*60+sec))<3,'countdown drift')
    assert.deepEqual((await stored(page)).active.items[i],item)
    await page.setViewportSize(i%2?{width:390,height:844}:{width:1366,height:850})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),page.viewportSize().width)
    await page.evaluate(()=>{window.segments=[]})
    await click('Read aloud')
    await page.waitForFunction(()=>window.segments.some(src=>src.startsWith('blob:')),null,{timeout:85000})
    const part=await page.evaluate(()=>window.segments.length)
    assert.ok(part>=1)
    if(i%5===0) await click('Flag for review')
    if(i!==39) {
      await answer(page,item,byId[item.id],i%4!==0)
      if(i%4!==0) count++
    }
    assert.equal(await page.locator('.feedback').count(),0)
    // Let the actual queued audio play, detecting playback failures.
    const ms=Math.min(90000,Math.max(5000,exam.start+(i+1)*110000-Date.now()-6000))
    await button(page,'Read aloud').waitFor({timeout:ms}).catch(async()=>{
      await click('Stop audio')
      log('Stopped long clip',item.id)
    })
    assert.deepEqual(errors,[])
    const played=await page.evaluate(()=>window.segments.length)
    log('Question',i+1,item.id,played,'segments, expected score',count)
    if(i===12||i===32) {
      const before=(await stored(page)).active
      await page.getByText('Save & exit',{exact:true}).click()
      await page.locator('.cp-resume').waitFor()
      await page.reload()
      await page.locator('.cp-resume').click()
      await page.locator('.stem').waitFor()
      assert.deepEqual((await stored(page)).active,before)
    }
    await click(i===39?'Review exam':'Next question')
  }
  await page.getByText('Review before submitting').waitFor()
  await click('Flagged (8)')
  assert.equal(await page.locator('.navigator button').count(),8)
  await click('Incomplete (1)')
  assert.equal(await page.locator('.navigator button').count(),1)
  await page.getByText('Save & exit',{exact:true}).click()
  await page.locator('.cp-resume').waitFor()
  await until(exam.deadline-60000)
  await page.locator('.cp-resume').click()
  await page.getByText('Review before submitting').waitFor()
  log('Review saved. Checking automatic submission.')
  await until(exam.deadline)
  await page.getByText('Answer review',{exact:true}).waitFor()
  const {active,history}=await stored(page)
  assert.equal(active,null)
  assert.equal(history[0].score,count)
  assert.equal(history[0].items.filter(i=>i.flagged).length,8)
  assert.equal(history[0].finished,exam.deadline)
  assert.deepEqual(errors,[])
  log('Passed real-time mock',count,'/ 40, 8 flagged, 1 unanswered')
} finally {
  await browser.close()
  await server.close()
}
