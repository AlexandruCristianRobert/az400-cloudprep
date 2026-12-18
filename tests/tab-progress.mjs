import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {answer,button,key,stored} from './practice-helpers.mjs'

const root=process.env.TEST_DIST||'dist'
const server=await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44294}})
const base=server.resolvedUrls.local[0]
const bank=JSON.parse(readFileSync(join(root,'data/bank.json')))
const byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const context=await browser.newContext({timezoneId:'Europe/Bucharest'})
const errors=[]
async function open(route) {
  const page=await context.newPage()
  page.setDefaultTimeout(4500)
  page.on('pageerror',err=>errors.push(err.message))
  await page.clock.install({time:new Date('2026-12-18T10:00:00Z')})
  await page.addInitScript(key=>{
    window.changes=0
    addEventListener('storage',e=>{if(e.key===key) window.changes++})
  },key)
  await page.goto(base+'#/'+route)
  await page.locator('header').waitFor()
  return page
}
try {
  const plan=await open('study')
  const lesson=await open('study/3.4')
  await button(lesson,'Mark complete').click()
  await plan.locator('.sp-coach a[href="#/study/lessons"]').filter({hasText:'1 of 19 marked read'}).waitFor()
  await button(plan,'It skips').click()
  await button(lesson,'Next step').click()
  await lesson.locator('.sp-walk [aria-current]').filter({hasText:'2'}).first().waitFor()
  await plan.getByText('Apply the fix',{exact:true}).waitFor()
  await button(plan,'Start diagnostic').click()
  await plan.locator('.stem').waitFor()
  await lesson.goto(base+'#/study')
  await lesson.locator('.sp-launch a[href="#/session"]').waitFor()
  await lesson.locator('.sp-launch a[href="#/session"]').click()
  for(let i=0;i<10;i++){
    const [page,other]=i%2?[plan,lesson]:[lesson,plan]
    await page.getByText('Question '+(i+1)+' of 10',{exact:true}).waitFor()
    const {active}=await stored(page)
    const item=active.items[i]
    await answer(page,item,byId[item.id])
    await button(page,'Check answer').click()
    await other.locator('.feedback.correct').waitFor()
    await button(page,i===9?'See results':'Next question').click()
  }
  await plan.locator('.cp-results').waitFor()
  await lesson.locator('a[href^="#/result/"]').first().waitFor()
  const done=await stored(lesson)
  assert.equal(done.history.length,1)
  assert.equal(done.history[0].score,10)
  assert.equal(done.days['2026-12-18'],10)
  assert.equal(done.learned[0],'3.4')
  assert.equal(done.examples['3.4'],1)
  assert.equal(done.warmups['2026-12-18'].choice,1)
  assert.ok(await plan.evaluate(()=>window.changes<60))
  await lesson.evaluate(()=>localStorage.clear())
  await plan.goto(base+'#/study')
  await plan.locator('.sp-coach a[href="#/study/lessons"]').filter({hasText:'0 of 19 marked read'}).waitFor()
  await button(plan,'Start diagnostic').waitFor()
  assert.deepEqual(errors,[])
  console.log('Two same-origin tabs shared study state and a 10-question diagnostic with no duplicate credit, and respected a clear-data event')
} finally {
  await browser.close()
  await server.close()
}
