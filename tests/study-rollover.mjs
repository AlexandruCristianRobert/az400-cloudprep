// Run after building. Keep Today open while the local date changes.
// This checks what an overnight learner actually sees on waking the tab.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {answer,button,stored} from './practice-helpers.mjs'
import {units,finish,examDay,openDay} from '../src/study/course.mjs'

const root=process.env.TEST_DIST||'dist'
const bank=JSON.parse(readFileSync(join(root,'data/bank.json')))
const byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const server=await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44295}})
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({timezoneId:'Europe/Bucharest',viewport:{width:390,height:844}})
page.setDefaultTimeout(7500)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const today=server.resolvedUrls.local[0]+'#/study'
const click=name=>button(page,name).click()
const day=86400000
async function expectPlan(unit) {
  await page.locator('.sp-feature h2').getByText(unit.title,{exact:true}).waitFor()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),page.viewportSize().width)
  assert.deepEqual(errors,[])
}
async function respond(first=false) {
  await page.locator('.stem').waitFor()
  const {active}=await stored(page)
  for(const [i,item] of active.items.entries()) {
    await page.getByText('Question '+(i+1)+' of '+active.items.length,{exact:true}).waitFor()
    await answer(page,item,byId[item.id],!first||i!==0)
    if(first&&i===1) await click('I’m unsure')
    await click('Check answer')
    await page.locator('.feedback').waitFor()
    await click(i===active.items.length-1?'See results':'Next question')
  }
  await page.locator('.cp-results').waitFor()
  await page.goto(today)
  await page.locator('.sp-feature').waitFor()
  return active.items.map(item=>item.id)
}
try {
  await page.clock.install({time:new Date('2026-12-18T23:54:00+02:00')})
  await page.goto(today)
  await expectPlan(units[0])
  await click('Start diagnostic')
  const [miss,guess]=await respond(true)
  await click('It skips')
  await click('Apply the fix')
  await page.clock.fastForward(8*60000)
  await expectPlan(units[1])
  await page.locator('.sp-predict h3').waitFor()
  const afterMidnight=(await stored(page)).assignments['2026-12-19']
  assert.equal(afterMidnight.carry,'3.4')
  assert.deepEqual(afterMidnight.due.slice(0,2),[miss,guess])
  assert.equal(await page.locator('[data-activity="topic:3.4"]').count(),1)
  await page.locator('.sp-launch .primary').click()
  const reviewed=await respond()
  assert.deepEqual(reviewed,afterMidnight.due)
  const {records}=await stored(page)
  assert.equal(records[miss].retained,0)
  assert.equal(records[miss].due,'2026-12-20')
  assert.equal(records[guess].retained,1)
  assert.equal(records[guess].due,'2026-12-22')
  // Leave the tab asleep over December 20, the scheduled retry.
  await page.clock.fastForward(2*day)
  await expectPlan(units[3])
  assert.ok((await stored(page)).assignments['2026-12-21'].due.includes(miss))
  await page.reload()
  await expectPlan(units[3])
  await page.locator('.sp-launch .primary').click()
  await respond()
  assert.equal((await stored(page)).records[miss].retained,1)
  for(const unit of [...units.slice(4),...finish,examDay,openDay]) {
    await page.clock.fastForward(day)
    await expectPlan(unit)
    if(unit.id==='mock') await button(page,'Start timed mock').waitFor()
    if(unit.id==='exam') assert.equal(await page.locator('.sp-sequence li').count(),1)
  }
  const state=await stored(page)
  assert.equal(state.exam,'2026-12-31')
  assert.equal(state.history.length,3)
  assert.equal(state.days['2026-12-18'],10)
  assert.equal(state.days['2026-12-19'],reviewed.length)
  console.log('Passed local midnight, missed-day catch-up, delayed credit, timed mock placement, exam day and January 1')
} finally {
  await browser.close()
  await server.close()
}
