// Exercise the production bundle at two isolated origins. No live site is contacted.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright-core'
import {button,key,stored} from './practice-helpers.mjs'
import {grade,makeSession} from '../src/engine.mjs'
import {maxBytes} from '../src/study/transfer/progress.mjs'

const root=resolve(process.env.TEST_DIST||'dist')
const local='http://127.0.0.1:4173/'
const hosted='https://cloudprep.test/az400-cloudprep/'
const bank=JSON.parse(readFileSync(resolve(root,'data/bank.json'),'utf8'))
bank.byId=Object.fromEntries(bank.questions.map(q=>[q.id,q]))
const [a,b]=bank.questions
const sample=grade({records:{},days:{}},[a,b].map(q=>({id:q.id,selected:q.a})),bank)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:1366,height:850}})
page.setDefaultTimeout(9000)
const errors=[]
const requests=[]
page.on('pageerror',err=>errors.push(err.message))
await page.route('**/*',async route=>{
  const url=route.request().url()
  requests.push(url)
  const base=[local,hosted].find(prefix=>url.startsWith(prefix))
  const file=base&&resolve(root,url.slice(base.length)||'index.html')
  if(!file?.startsWith(root+sep)) {
    errors.push(url)
    return route.abort()
  }
  await route.fulfill({path:file})
})
const click=name=>button(page,name).click()
const review=page.getByRole('dialog',{name:'Review import'})
const load=async(base,state)=>{
  await page.goto(base+'#/settings')
  await button(page,'Export progress').waitFor()
  await page.evaluate(({key,state})=>localStorage.setItem(key,JSON.stringify(state)),{key,state})
  await page.reload()
  await button(page,'Import progress').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await page.locator('input[type=file]').isVisible(),false)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  requests.length=0
}
async function choose(buffer) {
  const picker=page.waitForEvent('filechooser')
  await click('Import progress')
  await (await picker).setFiles({name:'progress.json',mimeType:'application/json',buffer})
}
try {
  await load(local,{...sample,name:'Private',notes:{[a.id]:'Private'},saved:[a.id,b.id],learned:['3.4'],
    oral:{'3.4-0':-1},workshops:{triggers:{solved:true}},simulations:{factory:{0:{solved:true}}},
    studyLog:{'check:3.4':{score:3,count:3}},fieldwork:{'3.4':{solved:true}}})
  const download=page.waitForEvent('download')
  await click('Export progress')
  const file=await download
  assert.equal(file.suggestedFilename(),'cloudprep-az400-progress.json')
  const bytes=readFileSync(await file.path())
  assert.ok(!bytes.includes('Private'))
  assert.deepEqual(requests,[])
  await page.setViewportSize({width:320,height:650})
  const active=makeSession(bank,{records:{}},{mode:'quiz',count:5,title:'Keep this session'})
  await load(hosted,{name:'Destination',goal:77,saved:[a.id],active})
  const before=await stored(page)
  assert.equal(before.active.start,active.start)
  await choose(Buffer.alloc(maxBytes+1))
  await page.getByText(/256 KB or less/).waitFor()
  await choose(Buffer.from('{"active":{}}'))
  await page.getByText(/Couldn’t read this file/).waitFor()
  await choose(bytes)
  await review.waitFor()
  assert.match(await review.innerText(),/Question records\s+2/)
  assert.match(await review.innerText(),/Bookmarks\s+1/)
  assert.ok(await review.evaluate(el=>el.scrollWidth<=el.clientWidth))
  assert.deepEqual(await stored(page),before)
  await click('Cancel')
  await review.waitFor({state:'detached'})
  assert.deepEqual(await stored(page),before)
  await choose(bytes)
  await click('Add progress')
  await page.getByText(/Progress added/).waitFor()
  assert.deepEqual(requests,[])
  await page.reload()
  await button(page,'Import progress').waitFor()
  const after=await stored(page)
  assert.deepEqual(after.active,before.active)
  assert.equal(after.name,'Destination')
  assert.equal(after.goal,77)
  assert.deepEqual(after.saved,[a.id,b.id])
  assert.deepEqual(after.records,JSON.parse(JSON.stringify(sample.records)))
  assert.ok(after.fieldwork['3.4'].solved&&after.workshops.triggers.solved&&after.simulations.factory[0].solved)
  await choose(bytes)
  await page.getByText(/Nothing new to add/).waitFor()
  assert.deepEqual(await stored(page),after)
  assert.deepEqual(errors,[])
  console.log('Transfer passed across origins, including hidden picker, invalid files, preview, cancel, merge, reload and repeat import.')
} finally {
  await browser.close()
}
