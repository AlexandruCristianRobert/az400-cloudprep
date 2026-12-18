// Run a complete first day through the production browser UI. Set TEST_DIST
// to point at an isolated build. --live uses the full three-hour budget,
// including the two five-minute breaks. Default run checks the same actions fast.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {button,stored,answer} from './practice-helpers.mjs'
import incidents from '../study/fieldwork/index.mjs'
import {workshops} from '../src/study/workshop/catalog.mjs'
import {simulate} from '../src/study/workshop/model.mjs'
import {missions} from '../src/study/conditions/missions.mjs'

const live=process.argv.includes('--live')
const root=process.env.TEST_DIST||'dist'
const bank=JSON.parse(readFileSync(join(root,'data/bank.json')))
const byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const server=process.env.TEST_SITE?null:await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44291}})
const base=process.env.TEST_SITE||server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:1366,height:850},timezoneId:'Europe/Bucharest'})
page.setDefaultTimeout(15000)
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
const log=(...s)=>console.log(new Date().toISOString(),...s)
const click=name=>button(page,name).click()
const get=value=>page.getByText(value,{exact:true})
const link=name=>page.getByRole('link',{name,exact:true}).first().click()
const launch=()=>page.locator('.sp-launch .primary').click()
const advance=()=>page.locator('.sp-next .primary').click()
const size=width=>page.setViewportSize({width,height:844})
let started
async function at(minute) {
  if(live) {
    const target=started+minute*60000
    while(Date.now()<target) await delay(target-Date.now())
  }
  assert.deepEqual(errors,[])
}
async function study(task) {
  await page.goto(base+'#/study')
  await page.locator('.sp-current').waitFor()
  assert.equal(await page.locator('.sp-current').getAttribute('data-activity'),task)
  assert.equal(await page.locator('.sp-block[open] .sp-current').count(),1)
  await launch()
}
async function quiz(start,minutes,count,stage) {
  await page.locator('.stem').waitFor()
  const {active}=await stored(page)
  assert.equal(active.items.length,count)
  assert.ok(active.pathKey.startsWith(stage+':'))
  const unit=minutes/count
  for(const [i,item] of active.items.entries()) {
    await get('Question '+(i+1)+' of '+count).waitFor()
    if(i===3&&stage==='baseline') {
      await link('Save & exit')
      await page.locator('.sp-feature').waitFor()
      await page.reload()
      await launch()
      await get('Question 4 of 10').waitFor()
    }
    await at(start+(i+.44)*unit)
    await answer(page,item,byId[item.id],!(i===0&&stage==='baseline'))
    if(i===1&&stage==='baseline') await click('I’m unsure')
    await at(start+(i+.64)*unit)
    await click('Check answer')
    await page.locator('.feedback').waitFor()
    if(i===4&&stage==='mixed') {
      await page.reload()
      await page.locator('.feedback').waitFor()
    }
    await at(start+(i+1)*unit)
    await click(i===count-1?'See results':'Next question')
    if((i+1)%3===0) log(stage,i+1,'of',count,'feedback checked')
  }
  await page.locator('.cp-results').waitFor()
  const next=await stored(page)
  assert.equal(next.history[0].score,count-Number(stage==='baseline'))
  assert.equal(next.studyLog[active.pathKey].start,active.start)
  log(stage,'finished',count,'questions')
}
async function diagnostic() {
  await at(.4)
  await click('It skips')
  await at(1)
  await click('Apply the fix')
  await at(1.7)
  await click('Try a variation')
  await at(2.4)
  await click('It skips')
  await page.locator('.sp-predict [role="status"]').getByText(/Correct/).waitFor()
  await at(3)
  await launch()
  await quiz(3,20,10,'baseline')
  await link('Start guided review')
  await get('Decision 1 of 2').waitFor()
  await at(24)
  await page.locator('.cp-reflect textarea').fill('Read the trigger and the path filter together.')
  await click('Compare with explanation')
  await click('Save rule')
  await at(25)
  await click('Next decision')
  await get('Decision 2 of 2').waitFor()
  await at(26)
  await click('Compare with explanation')
  await at(27)
  await click('Finish review')
  await get('Review complete').waitFor()
  await advance()
}
async function lesson() {
  await page.locator('.sp-walk').waitFor()
  assert.match(page.url(),/study\/3\.4$/)
  if(live) {
    await click('Listen to lesson')
    await button(page,'Stop audio').waitFor()
    await button(page,'Listen to lesson').waitFor({timeout:155000})
  }
  for(let i=0;i<3;i++) {
    await at(30+i*1.35)
    await click('Next step')
    await get('Step '+(i+2)+' of 4').waitFor()
  }
  for(let i=0;i<4;i++) {
    await at(33+i*.55)
    await click(i?'Skip Audit':'Run Audit')
    await page.locator('.sp-audit-values').waitFor()
    if(i<3) await click('Try next run')
  }
  await get('Compare all four outcomes').click()
  for(const el of await page.locator('.sp-compare summary').all()) await el.click()
  await at(36)
  await click('Mark complete')
  await link('Try the case')
  log('YAML walkthrough and four predictions complete')
  for(const [i,step] of incidents['3.4'].steps.entries()) {
    const options=page.locator('.sp-choice')
    await at(36.5+i*1.5)
    if(i===0) {
      await options.nth((step.correct+1)%step.choices.length).click()
      await click('Check decision')
      await click('Show hint')
      await page.reload()
      await page.locator('.sp-hint').waitFor()
    }
    await at(37+i*1.5)
    await options.nth(step.correct).click()
    await click(i?'Check decision':'Try again')
    await page.locator('.sp-choice.sp-right').waitFor()
    if(i<2) await click('Next decision')
  }
  await at(41)
  await link('Recall it from memory')
  await size(390)
  for(let i=0;i<5;i++) {
    await page.locator('.sp-memory textarea').waitFor()
    await at(41.45+i*.8)
    await click('Compare with answer')
    await at(41.8+i*.8)
    await click(i?'I recalled it':'Revisit later')
  }
  log('Guided case and five voice self-checks complete')
  await link('Try an independent check')
  await click('Start independent check')
  await quiz(45,6,3,'check')
  await page.getByText(/5 min break before block 2/).waitFor()
}
async function workshop(id,start) {
  const w=workshops.find(item=>item.id===id)
  await page.locator('.pw-picks button').first().click()
  await at(start+1)
  await click('Run original YAML')
  await page.locator('.pw-patches').waitFor()
  await at(start+2)
  await page.reload()
  const choose=async i=>{
    await page.locator('.pw-patches .pw-choices button').nth(i-1).click()
    await click('Run checks')
  }
  await at(start+3)
  await choose(w.edits.findIndex((e,i)=>i>0&&simulate(w,i).some(row=>!row.pass)))
  await page.locator('.pw-bad').first().waitFor()
  await at(start+5)
  await choose(w.edits.findIndex((e,i)=>simulate(w,i).every(row=>row.pass)))
  await at(start+6)
  const options=page.locator('.pw-transfer .pw-choices button')
  await options.nth(w.answers.findIndex(a=>!a.correct)).click()
  await at(start+7)
  await options.nth(w.answers.findIndex(a=>a.correct)).click()
  await page.locator('.pw-finish').waitFor()
  await at(start+8)
  log(id,'workshop complete')
}
async function write() {
  await link('Write your own condition')
  const editor=page.locator('.expr-editor textarea')
  await at(73)
  await click('Test condition')
  await page.locator('.expr-trace').waitFor()
  await at(74)
  await click('Next run')
  await at(75)
  await editor.fill('and(succeeded(),')
  await click('Test condition')
  await page.locator('#expr-error').waitFor()
  await at(76)
  await editor.fill('succeeded()')
  await click('Test condition')
  await page.locator('.expr-no').waitFor()
  await at(78)
  await click('Show hint')
  await at(79)
  await editor.fill(missions[0].solution)
  await editor.press('Control+Enter')
  await page.locator('.expr-success').waitFor()
  await at(81)
  await page.reload()
  await editor.waitFor()
  assert.equal(await editor.inputValue(),missions[0].solution)
  await click('Test condition')
  await at(82)
  await link('Back to today')
  log('Typed condition passed all sample builds and survived refresh')
}
async function simulation() {
  await advance()
  await page.locator('.cp-simulator').waitFor()
  const solved=()=>get('Challenge solved').waitFor()
  const change=n=>page.getByRole('combobox',{name:'Available agents'}).selectOption(String(n))
  const toggle=label=>page.getByLabel(label,{exact:true})
  await at(93)
  await click('Enlarge illustration')
  await at(94)
  await click('Close')
  await click('Check schedule')
  await click('Show hint')
  await at(96)
  await toggle('Integration waits for Unit').uncheck()
  await toggle('Integration').check()
  await toggle('Scan').check()
  await page.reload()
  await click('Check schedule')
  await solved()
  await at(98)
  await get('View Azure Pipelines dependencies').click()
  assert.match(await page.locator('.sim-output pre').innerText(),/dependsOn: \[Unit, Integration, Scan\]/)
  await click('Next challenge')
  await at(101)
  await change(3)
  await toggle('Scan waits for Integration').uncheck()
  await at(103)
  await click('Check schedule')
  await solved()
  log('First two simulation challenges passed')
  await at(104)
  await click('Next challenge')
  await size(390)
  await at(106)
  await change(2)
  await toggle('Integration waits for Unit').uncheck()
  await at(108)
  await toggle('Scan waits for Integration').check()
  await click('Check schedule')
  await solved()
  await at(110)
  await page.getByText(/5 min break before block 3/).waitFor()
  await page.reload()
  log('Simulation solved and block 2 complete')
}
async function lab() {
  await size(1366)
  await advance()
  const frame=page.frameLocator('iframe')
  const editor=frame.locator('#editor')
  await editor.waitFor()
  assert.match(await frame.locator('main .tag').first().innerText(),/Lesson 9/i)
  const starter=await editor.inputValue()
  await at(118)
  await frame.locator('#checkBtn').click()
  await frame.locator('#results .fail').first().waitFor()
  const update=[
    ['Publish test results','always()'],['Notify on failure','failed()'],
    ['Integration tests',"and(succeeded(), ne(variables['Build.Reason'], 'PullRequest'))"],
    ['Deploy',"and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))"]
  ]
  let draft=starter
  for(const [i,[name,expr]] of update.entries()) {
    await at(120+2*i)
    draft+="\n  - script: echo step\n    displayName: '"+name+"'\n    condition: "+expr+"\n"
    await editor.fill(draft)
    await frame.locator('#checkBtn').click()
    if(i===1) log('YAML editor accepted the first two steps')
  }
  await frame.locator('#ex.solved').waitFor()
  await page.locator('.labShell [role="status"]').getByText(/Solved/).waitFor()
  await at(129)
  await link('Study path')
  await page.locator('.sp-feature').waitFor()
  await at(130)
  log('Four-step YAML lab passed and the plan updated')
}
try {
  await page.addInitScript(()=>{
    const Native=window.Audio
    window.Audio=class extends Native {constructor(...args){super(...args);this.muted=true}}
  })
  // Keep the same first-day assignments when the test is run later or
  // close to midnight. The three-hour pacing uses the Node wall clock.
  const startOfDay=Date.parse('2026-12-18T00:00:00+02:00')
  const latestStart=Date.parse('2026-12-18T20:59:00+02:00')
  if(!live||Date.now()<startOfDay||Date.now()>latestStart)
    await page.clock.install({time:new Date('2026-12-18T07:30:00Z')})
  started=Date.now()
  await page.goto(base+'#/study')
  await page.locator('.sp-feature').waitFor()
  assert.equal((await stored(page)).exam,'2026-12-31')
  assert.equal((await stored(page)).plan.minutes,180)
  log(live?'Three-hour day started':'Checking first-day transitions')
  await diagnostic()
  await lesson()
  await page.reload()
  await at(56)
  await size(1366)
  await advance()
  await workshop('dependencies',56)
  await page.locator('.pw-finish .primary').click()
  await workshop('conditions',64)
  await write()
  await study('target:2026-12-18')
  await quiz(82,10,5,'target')
  await simulation()
  await at(115)
  await lab()
  await study('mixed:2026-12-18')
  await quiz(130,30,15,'mixed')
  await advance()
  await quiz(160,18,5,'deep')
  await get('Today’s plan is complete').waitFor()
  await page.goto(base+'#/study')
  await page.locator('.sp-feature').waitFor()
  await page.reload()
  await get(/10 of 10 assignments done/).waitFor()
  await at(180)
  const final=await stored(page)
  assert.equal(final.days['2026-12-18'],38)
  assert.equal(final.active,null)
  assert.equal(final.history.length,5)
  assert.equal(final.oral['3.4-0'],-1)
  assert.equal(Object.keys(final.notes).length,1)
  assert.equal(final.workshops['write-guard'].solved,true)
  assert.ok(final.fieldwork['3.4'].solved)
  assert.deepEqual(errors,[])
  log('All 10 assignments passed with 38 answers, the saved rule, recall and retries preserved')
} catch(error) {
  log('Failure at',page.url(),errors)
  await page.screenshot({path:'.tmp/first-day-failure.png'})
  throw error
} finally {
  await browser.close()
  await server?.close()
}
