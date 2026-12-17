import {chromium} from 'playwright-core'
import {resolve,sep} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const base = process.env.TEST_SITE || 'https://cloudprep.test/az400-cloudprep/'
const root = resolve('dist')
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const bank = JSON.parse(readFileSync('public/data/bank.json','utf8'))
const byId = Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const page = await browser.newPage({viewport:{width:1366,height:850}})
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('response',response=>{if(response.status()>=400) errors.push(response.status()+' '+response.url())})
page.setDefaultTimeout(9000)
if (!process.env.TEST_SITE) {
  // Exercise the production bundle under a project subpath with no server dependency.
  await page.route(base+'**',async route=>{
    const file = resolve(root,route.request().url().slice(base.length)||'index.html')
    assert.ok(file.startsWith(root+sep))
    await route.fulfill({path:file})
  })
}
const button=name=>page.getByRole('button',{name,exact:true})
const goto=async path=>{await page.goto(base+'#/'+path);await page.locator('header').waitFor()}
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cloudprep.az400.v1')))
const expectText=async text=>page.getByText(text,{exact:true}).first().waitFor()
try {
  await goto('')
  await button('Start practice').click()
  await expectText('Question 1 of 10')
  await button('Bookmark question').click()
  await page.reload()
  await button('Remove bookmark').waitFor()
  const first=(await state()).active.items[0].id
  for(let i=0;i<10;i++){
    const item=(await state()).active.items[i]
    const q=byId[item.id]
    assert.equal(q.th[0],'3')
    const answers=i?q.a:item.order.filter(k=>!q.a.includes(k)).slice(0,1).concat(q.a.slice(1))
    for(const choice of answers) await page.locator('.option').nth(item.order.indexOf(choice)).click()
    await button('Check answer').click()
    await expectText(i?'Correct':'Not quite')
    await button(i===9?'See results':'Next question').click()
    if(i<9) await expectText('Question '+(i+2)+' of 10')
  }
  await expectText('Build and release pipelines · 90% correct')
  assert.equal((await state()).records[first].right,false)
  await goto('bookmarks')
  await expectText('1 saved')
  await goto('')
  await expectText('Review your questions')
  await button('Start practice').click()
  await expectText('Question 1 of 1')
  assert.equal((await state()).active.items[0].id,first)
  console.log('Grading, feedback, resume, bookmarks and spaced review passed')
  await goto('practice')
  await button('Start mock exam').click()
  await button('Start new session').click()
  await expectText('Question 1 of 40')
  await button('Flag for review').click()
  await page.locator('.option').first().click()
  await button('Review').click()
  await button('Submit exam').click()
  await expectText('Answer review')
  assert.equal((await state()).history[0].items[0].flagged,true)
  await goto('practice')
  await button('Start mock exam').click()
  await expectText('Question 1 of 40')
  await page.evaluate(()=>{
    const key='cloudprep.az400.v1'
    const s=JSON.parse(localStorage.getItem(key))
    s.active.deadline=Date.now()-1
    localStorage.setItem(key,JSON.stringify(s))
  })
  await page.reload()
  await expectText('Answer review')
  assert.equal((await state()).active,null)
  console.log('Mock exam submission and automatic timeout passed')
  await goto('study/3.4')
  await button('Mark complete').click()
  await button('Completed · Undo').waitFor()
  await goto('voice/3.4')
  await button('Start voice session').click()
  await page.getByRole('textbox').fill('It depends on the environment.')
  await button('Check answer').click()
  await button('Got it').click()
  await button('End session').click()
  assert.equal(Object.keys((await state()).oral).length,1)
  await goto('labs/bicep')
  await page.frameLocator('iframe').locator('body').getByText(/Bicep/).first().waitFor()
  await goto('media/jobs')
  await page.locator('video').waitFor()
  for (const tag of ['video','audio']) {
    if(tag==='audio') await button('Audio').click()
    await page.locator(tag).evaluate(async el=>{el.muted=true;await el.play()})
    await page.waitForFunction(t=>document.querySelector(t)?.currentTime>0.1,tag,{timeout:15000})
  }
  console.log('Reading, voice fallback, embedded lab, video and MP3 playback passed')
  await page.setViewportSize({width:360,height:780})
  await goto('')
  await button('Open navigation').click()
  await page.getByRole('link',{name:'Study path',exact:true}).first().click()
  await page.getByText('1 of 19 lessons complete').waitFor()
  await button('Search topics').click()
  await page.getByRole('searchbox').fill('YAML')
  await page.getByRole('dialog').getByRole('link').filter({hasText:'Pipeline authoring in YAML'}).click()
  await expectText('Make deployment wait for every check')
  for(const path of ['','study','study/3.4','media','media/jobs','labs','practice','voice','progress','bookmarks','settings']){
    await goto(path)
    await page.waitForTimeout(100)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360,'Mobile overflow at /'+path)
  }
  assert.deepEqual(errors,[])
  console.log('Mobile navigation and layout passed. No page errors.')
} finally {
  await browser.close()
}
