// Run "npm run build" first. A disposable browser works through the entire curriculum.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import {preview} from 'vite'
import {answer,button,key,stored} from './practice-helpers.mjs'

const bank=JSON.parse(readFileSync('dist/data/bank.json','utf8'))
const byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const server=await preview({base:'/cloudprep/',preview:{host:'127.0.0.1',port:44160}})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:1366,height:850},reducedMotion:'reduce'})
page.setDefaultTimeout(12000)
const errors=[]
const seen=new Set()
const count={}
const click=name=>button(page,name).click()
const goto=async route=>{await page.goto(base+'#/'+route);await page.locator('header').waitFor()}
const resize=width=>page.setViewportSize({width,height:width>900?850:800})
const noOverflow=async id=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),id)
const snapshot=async name=>{
  if(!process.env.PRACTICE_SHOTS) return
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'.tmp/practice-shots/'+name+'.png',fullPage:true})
}
if(process.env.PRACTICE_SHOTS) mkdirSync('.tmp/practice-shots',{recursive:true})
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
async function runSet(study) {
  await page.locator('.stem').waitFor()
  const {active}=await stored(page)
  assert.equal(active.items.length,study?study.ids.length:15)
  if(study) assert.deepEqual(active.items.map(x=>x.id),study.ids)
  for(const [i,item] of active.items.entries()) {
    await page.getByText('Question '+(i+1)+' of '+active.items.length,{exact:true}).waitFor()
    const q=byId[item.id]
    const correct=!study||i!==1
    assert.ok(!seen.has(q.id),q.id)
    seen.add(q.id)
    count[q.kind]=(count[q.kind]||0)+1
    const width=[1366,390,820,320,1024,1440,650,920,375,1280][i%10]
    await resize(width)
    assert.equal(await button(page,'Check answer').isDisabled(),true)
    assert.equal(await page.locator('.cp-evidence').count(),q.exhibit?1:0)
    assert.equal(await page.locator('.cp-brief').count(),study?1:0)
    if(study&&i===0) {
      await snapshot(study.id)
      await click('Enlarge illustration')
      const art=page.getByRole('dialog',{name:study.title}).getByRole('img')
      await art.waitFor()
      assert.equal(await art.evaluate(img=>img.naturalWidth),1024)
      assert.ok(await art.getAttribute('alt'))
      await page.keyboard.press('Escape')
      await art.waitFor({state:'detached'})
    }
    if(q.kind==='match'&&count.match===1) await snapshot('match')
    await noOverflow(q.id)
    await answer(page,item,q,correct)
    if(q.kind==='sequence'&&count.sequence===1) {
      await click('Move step 1 down')
      await click('Move step 2 up')
      await snapshot('sequence')
    }
    if(i===2&&study) {
      const prev=(await stored(page)).active
      await page.reload()
      await page.locator('.stem').waitFor()
      assert.deepEqual((await stored(page)).active,prev)
    }
    await click('Check answer')
    await page.locator('.feedback strong').filter({hasText:correct?'Correct':'Not quite'}).first().waitFor()
    if(q.why&&!correct) {
      const index=item.order.findIndex(n=>!q.a.includes(n))
      const note=await page.locator('.cp-why').innerText()
      assert.ok(note.includes('option '+String.fromCharCode(65+index)),q.id)
      assert.ok(note.includes(q.why[item.order[index]]),q.id)
    } else assert.equal(await page.locator('.cp-why').count(),0)
    assert.equal(await page.locator('.feedback a[target]').getAttribute('href'),bank.references[q.reference])
    await noOverflow(q.id+' feedback')
    if(study&&i===1) await snapshot(study.id+'-feedback')
    await click(i===active.items.length-1?'See results':'Next question')
  }
  await page.locator('.cp-results').waitFor()
  const {history}=await stored(page)
  assert.equal(history[0].score,active.items.length-Number(!!study))
  if(study) {
    await page.getByLabel('Filter answers').selectOption('missed')
    assert.equal(await page.locator('.cp-review-item').count(),1)
    await page.locator('.cp-review-item>summary').click()
    await noOverflow(study.id+' result')
    if(study.id==='harbor') {
      await snapshot('retry')
      await click('Retry missed (1)')
      await page.locator('.stem').waitFor()
      const [item]=(await stored(page)).active.items
      assert.equal(item.id,study.ids[1])
      await answer(page,item,byId[item.id])
      await click('Check answer')
      await click('See results')
      await page.locator('.cp-results').waitFor()
      assert.equal((await stored(page)).records[item.id].tries,2)
    }
  }
  console.log(active.title,'verified',seen.size,'items')
}
try {
  await goto('practice')
  await page.locator('.cp-cover').first().waitFor()
  await page.evaluate(k=>{
    localStorage.removeItem(k)
    localStorage.setItem('cloudprep.az400.v1',JSON.stringify({
      name:'Pilot',learned:['3.9'],saved:['old'],records:{old:{right:false}},days:{'2025-01-03':12},
      active:{items:[{id:'old'}]},history:[{items:[{id:'old'}]}]
    }))
  },key)
  await page.reload()
  await page.locator('.cp-cover').first().waitFor()
  const migrated=await stored(page)
  assert.deepEqual(migrated.learned,['3.9'])
  assert.deepEqual(migrated.days,{'2025-01-03':12})
  assert.equal(migrated.active,null)
  assert.deepEqual(migrated.records,{})
  assert.deepEqual(migrated.saved,[])
  assert.deepEqual(migrated.history,[])
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('cloudprep.az400.v1')).saved[0]),'old')
  await click('Next cases')
  await page.getByText(bank.studies[3].title).waitFor()
  await click('Previous cases')
  await snapshot('gallery')
  await page.getByLabel('Difficulty').selectOption('challenge')
  await page.getByText('95 available · Instant feedback').waitFor()
  await page.getByLabel('Difficulty').selectOption('core')
  await page.getByText('190 available · Instant feedback').waitFor()
  for(const study of bank.studies) {
    await goto('practice')
    await resize(1366)
    await click('View all '+bank.studies.length)
    await page.locator('.cp-cover').filter({hasText:study.title}).click()
    await runSet(study)
  }
  for(const theme of bank.themes) {
    await goto('practice/'+theme.id)
    const domain=page.getByLabel('Select domain or topic')
    assert.equal(await domain.inputValue(),theme.id)
    await click('15 questions')
    await click('Start practice')
    await runSet()
  }
  assert.equal(seen.size,bank.questions.length)
  await goto('practice')
  await page.getByLabel('Unseen only').check()
  assert.equal(await button(page,'Start practice').isDisabled(),true)
  await page.getByLabel('Unseen only').uncheck()
  await page.getByLabel('Question format').selectOption('sequence')
  await click('Start practice')
  await page.locator('.stem').waitFor()
  assert.ok((await stored(page)).active.items.every(item=>byId[item.id].kind==='sequence'))
  assert.deepEqual(errors,[])
  console.log('Full curriculum verified',count)
} finally {
  await browser.close()
  await server.close()
}
