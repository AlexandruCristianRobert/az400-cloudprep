// Run against a production build. --listen plays every study and recall clip in
// full at normal speed (muted Chromium). --paced adds estimated reading time.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {answer,button,stored} from './practice-helpers.mjs'
import incidents from '../study/fieldwork/index.mjs'
import guides from '../study/guides/index.mjs'
import predictions from '../study/predictions.mjs'
import labs from '../study/labs.json' with {type:'json'}
import {workshops} from '../src/study/workshop/catalog.mjs'
import {simulate} from '../src/study/workshop/model.mjs'
import {themes} from '../src/study/course.mjs'

const root=process.env.TEST_DIST||'dist'
const data=file=>JSON.parse(readFileSync(join(root,'data',file+'.json'),'utf8'))
const byId=Object.fromEntries(data('bank').questions.map(q=>[q.id,q]))
const lessons=Object.fromEntries(data('lessons').map(l=>[l.theme,l]))
const listen=process.argv.includes('--listen')
const paced=process.argv.includes('--paced')
let played=0
const chapter=process.env.STUDY_ONLY
const server=process.env.TEST_SITE?null:await preview({base:'/cloudprep/',build:{outDir:root},preview:{host:'127.0.0.1',port:44213}})
const base=process.env.TEST_SITE||server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const errors=[]
const page=await browser.newPage({viewport:{width:1366,height:850},reducedMotion:'reduce',timezoneId:'Europe/Bucharest'})
page.setDefaultTimeout(9000)
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
const width=w=>page.setViewportSize({width:w,height:850})
const click=name=>button(page,name).click()
const goto=async(route,selector)=>{
  await page.goto(base+'#/'+route)
  await page.locator(selector).first().waitFor()
}
const log=(...args)=>console.log(new Date().toISOString(),...args)
const ui=async name=>{
  await page.evaluate(()=>document.fonts.ready)
  const w=page.viewportSize().width
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),w,name+' at '+w)
  assert.deepEqual(errors,[])
}
const read=async(selector,min=2)=>{
  if(!paced) return
  const words=(await page.locator(selector).first().innerText()).trim().split(/\s+/).length
  await delay(1000*Math.max(min,words/3))
}
async function play(label,file) {
  if(!listen) return
  await click(label)
  await button(page,'Stop audio').waitFor()
  await page.waitForFunction(file=>window.ended.includes(file),file,{timeout:160000})
  await button(page,label).waitFor()
  played++
  if(file.match(/^\d\.\d\.mp3$/)) log('Lesson narration ended',file)
  assert.deepEqual(errors,[])
}
async function quiz({wrong=false,note=false}={}) {
  await page.locator('.stem').waitFor()
  const {active}=await stored(page)
  for(const [i,item] of active.items.entries()) {
    await page.getByText('Question '+(i+1)+' of '+active.items.length,{exact:true}).waitFor()
    const question=byId[item.id]
    await read('.cp-paper',10)
    await answer(page,item,question,!(wrong&&i===0))
    if(note&&i===1) await click('I’m unsure')
    await click('Check answer')
    await page.locator('.feedback').waitFor()
    await read('.feedback')
    if(note&&!i) {
      await page.locator('.sp-note summary').click()
      await page.locator('.sp-note textarea').fill('Check the branch and the earlier job status.')
      await click('Save rule')
      await page.getByText('Saved in Review',{exact:true}).waitFor()
    }
    await ui(item.id)
    await click(i===active.items.length-1?'See results':'Next question')
  }
  await page.locator('.cp-results').waitFor()
  const state=await stored(page)
  const expected=active.items.length-Number(wrong)
  assert.equal(state.history[0].score,expected)
  assert.equal(state.studyLog[active.pathKey].score,expected)
  return active
}
async function starter(){
  await goto('study','.sp-feature')
  assert.equal((await stored(page)).exam,'2026-12-31')
  assert.equal((await stored(page)).plan.minutes,180)
  await ui('today')
  await click('It skips')
  await click('Apply the fix')
  assert.match(await page.locator('.sp-predict pre').textContent(),/succeeded/)
  await click('Try prediction again')
  assert.doesNotMatch(await page.locator('.sp-predict pre').textContent(),/succeeded/)
  await click('It runs')
  await click('Try a variation')
  await click('It skips')
  await page.locator('.sp-predict [role="status"]').getByText(/Correct/).waitFor()
  await click('Return to first run')
  await page.locator('.sp-predict [role="status"]').getByText(/Correct/).waitFor()
  assert.equal(await page.locator('.sp-block').count(),3)
  await click('Adjust this day')
  await page.getByLabel(/Time on Fri/).selectOption('30')
  assert.equal(await page.locator('.sp-tasks>ol>li').count(),2)
  assert.equal((await stored(page)).plan.minutes,180)
  await page.reload()
  await click('30 min available this day')
  await page.getByLabel(/Time on Fri/).selectOption('')
  assert.equal(await page.locator('.sp-block').count(),3)
  await page.locator('.sp-block summary').nth(1).click()
  await page.locator('.sp-block a[href="#/study/write/guard"]').waitFor()
  await click('Start diagnostic')
  await page.locator('.stem').waitFor()
  await page.getByText('Save & exit',{exact:true}).click()
  await page.reload()
  await page.getByText('Resume session',{exact:true}).click()
  const active=await quiz({wrong:true,note:true})
  assert.ok((await stored(page)).records[active.items[1].id].unsure)
  assert.equal(active.items.length,10)
  assert.equal(new Set(active.items.map(x=>byId[x.id].th[0])).size,5)
  await page.locator('.sp-next .primary').click()
  await page.locator('.sp-example').waitFor()
  assert.match(page.url(),/study\/3\.4$/)
  await goto('study/review','.sp-list')
  await page.getByLabel('Review status').selectOption('notes')
  assert.equal(await page.locator('.sp-item').count(),1)
  await page.locator('.sp-item > summary').click()
  await page.getByText('Check the branch and the earlier job status.',{exact:true}).first().waitFor()
  await goto('study/schedule','.sp-calendar')
  assert.equal(await page.locator('.sp-calendar li').count(),13)
  await page.locator('.sp-calendar a').last().click()
  await page.getByText('One last recall check',{exact:true}).waitFor()
  await click('Edit study plan')
  await page.getByLabel('Time available each day').selectOption('90')
  await page.getByLabel('Target exam date').fill('2026-12-29')
  await click('Save plan')
  await goto('study/schedule','.sp-calendar')
  assert.equal(await page.locator('.sp-calendar li').count(),11)
  await click('Edit plan')
  await page.getByLabel('Time available each day').selectOption('180')
  await page.getByLabel('Target exam date').fill('2026-12-31')
  await click('Save plan')
  log('Diagnostic, resume, saved rule, recommendation and editable calendar passed')
}

async function lesson(id){
  const example=guides[id]
  const incident=incidents[id]
  const notes=lessons[id]
  await goto('study/'+id,'.sp-example')
  await play('Listen to lesson',id+'.mp3')
  await read('.sp-example > div:first-child')
  for(let i=0;i<example.walkthrough.length;i++) {
    await page.getByText('Step '+(i+1)+' of '+example.walkthrough.length,{exact:true}).waitFor()
    if(predictions[id]?.index===i) {
      await read('.sp-prompt')
      await page.locator('.sp-prompt .sp-choice').first().click()
      await page.locator('.sp-prompt-feedback').waitFor()
      await click('Predict again')
      await page.locator('.sp-prompt .sp-choice').nth(predictions[id].correct).click()
      await page.locator('.sp-prompt-feedback').getByText('Correct',{exact:true}).waitFor()
    }
    if(id==='3.4'&&i===3) {
      for(let j=0;j<4;j++) {
        await click(j===0?'Run Audit':'Skip Audit')
        await page.locator('.sp-audit-values').waitFor()
        if(j<3) await click('Try next run')
      }
      await page.getByText('Compare all four outcomes',{exact:true}).click()
    }
    await page.locator('.sp-board .cp-evidence').waitFor()
    await ui(id+' worked step '+i)
    await read('.sp-walk',10)
    if(i<example.walkthrough.length-1) await click('Next step')
  }
  for(const option of await page.locator('.sp-compare details').all()) {
    await option.locator('summary').click()
    await option.locator('.sp-pair').waitFor()
    await ui(id+' comparison')
    if(paced) await delay(1000*(await option.innerText()).split(/\s+/).length/3)
  }
  await click('Mark complete')
  if(paced) log(id,'worked examples and comparisons passed')
  await page.getByText('Try the case',{exact:true}).click()
  await page.locator('.sp-incident').waitFor()
  for(const [i,step] of incident.steps.entries()) {
    const choices=page.locator('.sp-choice')
    await page.getByText(step.title,{exact:true}).first().waitFor()
    await ui(id+' case '+i)
    await read('.sp-incident',10)
    if(i===0) {
      await choices.nth((step.correct+1)%step.choices.length).click()
      await click('Check decision')
      await page.locator('.sp-warn').waitFor()
      await read('.sp-warn')
      await click('Show hint')
      await page.reload()
      await page.locator('.sp-hint').waitFor()
      await read('.sp-hint')
      await ui('resume '+id)
    }
    await choices.nth(step.correct).click()
    await click(i===0?'Try again':'Check decision')
    await page.locator('.sp-choice.sp-right').waitFor()
    if(id==='3.4') {
      const trace=await page.locator('.sp-io').innerText()
      assert.ok(trace.includes(i===2?'Exit 1':'pkg-84'))
    }
    await read('.sp-options .sp-why')
    if(i<2) await click('Next decision')
  }
  await page.getByText('Case solved',{exact:true}).waitFor()
  if(paced) log(id,'case solved with reload and hint')
  await page.getByText('2 of 3 correct on your first attempt without a hint.',{exact:true}).waitFor()
  await page.getByText('Recall it from memory',{exact:true}).click()
  for(const [i,card] of notes.recall.entries()){
    await page.locator('.sp-memory textarea').waitFor()
    assert.equal((await page.locator('.sp-memory h2').innerText()).replaceAll('℠',''),card.prompt.replaceAll('`',''))
    await play('Listen to prompt',id+'-'+i+'-prompt.mp3')
    await read('.sp-memory h2',8)
    await page.locator('.sp-memory textarea').fill('A private answer for comparison.')
    await click('Compare with answer')
    await page.locator('.sp-memory .sp-why').waitFor()
    await play('Listen to answer',id+'-'+i+'-answer.mp3')
    await read('.sp-memory .sp-why')
    await ui('recall '+id)
    await click(!i?'Revisit later':'I recalled it')
  }
  await page.getByText('Try an independent check',{exact:true}).click()
  await click('Start independent check')
  const s=await quiz()
  assert.equal(s.items.length,3)
  assert.ok(s.items.every(row=>byId[row.id].th===id))
  const state=await stored(page)
  assert.ok(state.learned.includes(id))
  assert.equal(state.oral[id+'-0'],-1)
  assert.ok(!JSON.stringify(state).includes('A private answer'))
  assert.ok(state.fieldwork[id].solved)
  log(id,'passed lesson,',example.walkthrough.length,'steps, 3 case decisions,',notes.recall.length,'recalls, 3 checked questions')
}

async function workshop(w) {
  await goto('study/workshop/'+w.id,'.pw-picks')
  await page.locator('.pw-picks button').first().click()
  await click('Run original YAML')
  await page.locator('.pw-patches').waitFor()
  await page.reload()
  await ui(w.id)
  const patches=page.locator('.pw-patches .pw-choices button')
  const choose=async i=>{await patches.nth(i-1).click();await click('Run checks')}
  await choose(w.edits.findIndex((e,i)=>i>0&&simulate(w,i).some(row=>!row.pass)))
  await page.locator('.pw-bad').first().waitFor()
  await choose(w.edits.findIndex((e,i)=>simulate(w,i).every(row=>row.pass)))
  const options=page.locator('.pw-transfer .pw-choices button')
  await options.nth(w.answers.findIndex(a=>!a.correct)).click()
  await page.locator('.pw-correction').waitFor()
  await options.nth(w.answers.findIndex(a=>a.correct)).click()
  await page.locator('.pw-finish').waitFor()
  await ui(w.id)
  assert.ok((await stored(page)).workshops[w.id].solved)
}

async function labLinks(){
  for(const [topic,list] of Object.entries(labs)) {
    for(const t of list){
      await goto('study/'+topic+'/resources','.sp-page')
      await page.locator('a[href="#/labs/'+t.slug+'/'+(t.index+1)+'"]').click()
      const frame=page.frameLocator('iframe')
      const tag=frame.locator('main .tag').first()
      await tag.waitFor()
      assert.match(await tag.innerText(),new RegExp('(?:lesson|module)\\s+'+(t.index+1)+'\\b','i'),t.slug)
      await ui(t.slug)
    }
  }
  log('Verified',Object.values(labs).flat().length,'precise lab links')
  await goto('labs/yaml-pipelines/5','.labShell')
  const frame=page.frameLocator('iframe')
  await frame.locator('#nextBtn').click()
  await frame.locator('main .tag').filter({hasText:/module 6/i}).first().waitFor()
  await click('Reopen goal')
  await frame.locator('main .tag').filter({hasText:/module 5/i}).first().waitFor()
  assert.equal(await page.evaluate(()=>localStorage.getItem('az400:lab:yaml-pipelines:current')),'5')
}

try {
  await page.addInitScript(()=>{
    window.ended=[]
    const Audio=window.Audio
    window.Audio=class extends Audio {
      constructor(){
        super()
        this.muted=true
        this.addEventListener('ended',()=>window.ended.push(this.src.split('/').pop()))
      }
    }
  })
  // Keep the 13-day fixture reproducible without replacing native audio clocks.
  if(!listen&&!paced) await page.clock.install({time:new Date('2026-12-18T07:25:00Z')})
  if(!chapter||chapter==='starter') await starter()
  if(!chapter||chapter==='lessons') {
    for(const [index,id] of themes.entries()) {
      if(index<Number(process.env.STUDY_FROM||0)) continue
      await width([1366,390,320,834,1024][index%5])
      await lesson(id)
    }
    if(listen) {
      assert.equal(played,themes.slice(Number(process.env.STUDY_FROM||0)).reduce((n,id)=>n+1+2*lessons[id].recall.length,0))
      log('Full audio clips played',played)
    }
  }
  if(!chapter||chapter==='workshops') {
    for(const [i,w] of workshops.entries()) {
      await width(i%2?1366:320)
      await workshop(w)
    }
    log('All workshops passed including wrong predictions, changes, retests and transfer questions')
  }
  if(!chapter||chapter==='labs') {
    await width(1280)
    await labLinks()
  }
  assert.deepEqual(errors,[])
  log('Study checks passed')
} catch(error) {
  log('Failure at',page.url(),errors)
  await page.screenshot({path:'.tmp/study-failure.png'})
  throw error
} finally {
  await browser.close()
  await server?.close()
}
