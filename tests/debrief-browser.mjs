import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {button,stored,key} from './practice-helpers.mjs'
import {complete} from '../src/engine.mjs'

const root=process.env.TEST_DIST||'dist'
const bank=JSON.parse(readFileSync(join(root,'data/bank.json')))
bank.byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const server=await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44265}})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:390,height:844}})
page.setDefaultTimeout(7500)
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
const base=server.resolvedUrls.local[0]
const click=name=>button(page,name).click()
const get=value=>page.getByText(value,{exact:true})
async function width(w) {
  await page.setViewportSize({width:w,height:820})
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),w)
}
try {
  await page.clock.install({time:new Date('2026-12-28T08:00:00Z')})
  await page.goto(base+'#/study')
  await page.locator('.sp-feature').waitFor()
  const state=await stored(page)
  state.plan.since='2026-12-18'
  const sample=['single','multiple','match','sequence'].map(kind=>bank.questions.find(q=>q.kind===kind&&!q.study))
  sample.push(bank.byId['cp-dock-join'],bank.questions.find(q=>q.kind==='match'&&q.study)||bank.questions.filter(q=>q.kind==='match')[1])
  const session={title:'Timed rehearsal',mode:'mock',pathKey:'mock:2026-12-28',start:Date.parse('2026-12-28T07:15:00Z'),
    items:sample.map((q,i)=>({id:q.id,order:q.o.map((_,n)=>n).reverse(),selected:
      i===5?q.rows.map(()=>null):i===4?[]:i>=2?[...q.a].reverse():q.a,flagged:i===0||i===2,unsure:i===1}))}
  const final=complete(state,session,bank,Date.parse('2026-12-28T07:45:00Z'))
  await page.evaluate(({key,final})=>localStorage.setItem(key,JSON.stringify(final)),{key,final})
  await page.reload()
  await page.locator('.sp-launch a[href$="/review"]').waitFor()
  const before=await stored(page)
  await page.locator('.sp-launch a').click()
  for(let i=0;i<6;i++) {
    await get('Decision '+(i+1)+' of 6').waitFor()
    assert.equal(await page.locator('.feedback').count(),0)
    await width(i%2?1366:320)
    await page.locator('.cp-reflect summary').click()
    await page.locator('.cp-reflect textarea').fill(i===0?'Commit to the exact constraint.':'Throwaway line '+i)
    await click('Compare with explanation')
    await page.locator('.feedback').waitFor()
    await width(i%2?390:360)
    if(i===0) {
      await click('Save rule')
      await get('Saved in Review').waitFor()
    }
    await click(i<5?'Next decision':'Finish review')
    if(i===1) {
      await get('Decision 3 of 6').waitFor()
      await page.reload()
      await get('Decision 3 of 6').waitFor()
      await page.getByRole('link',{name:'Session results',exact:true}).click()
      await page.getByText('Resume review',{exact:true}).click()
    }
  }
  await get('Review complete').waitFor()
  const done=await stored(page)
  assert.deepEqual(done.records,before.records)
  assert.equal(done.history[0].reviewed,6)
  assert.equal(done.history[0].score,final.history[0].score)
  assert.deepEqual(done.days,final.days)
  assert.equal(done.studyLog['debrief:2026-12-28'].day,'2026-12-28')
  assert.deepEqual(Object.values(done.notes),['Commit to the exact constraint.'])
  assert.ok(!JSON.stringify(done).includes('Throwaway line'))
  assert.deepEqual(errors,[])
  console.log('Guided review passed for six decisions, four formats, reload, exit, resume, saved rule, flags, uncertainty and blank answers')
} catch(error) {
  console.error(page.url(),errors)
  await page.screenshot({path:'.tmp/debrief-failure.png'})
  throw error
} finally {
  await browser.close()
  await server.close()
}
