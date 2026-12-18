// Fresh, isolated browser. Verify keyboard interaction, focus visibility and
// the typed job-condition exercises on landscape phones and large screens.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {missions,fixtures} from '../src/study/conditions/missions.mjs'
import incidents from '../study/fieldwork/index.mjs'
import {button,stored} from './practice-helpers.mjs'
const server=await preview({base:'/cloudprep/',build:{outDir:process.env.TEST_DIST||'dist'},preview:{host:'127.0.0.1',port:44261}})
const base=server.resolvedUrls.local[0]
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
page.setDefaultTimeout(7500)
const errors=[]
page.on('pageerror',err=>errors.push(err.message))
page.on('response',resp=>{if(resp.status()>=400) errors.push(resp.status()+' '+resp.url())})
const press=key=>page.keyboard.press(key)
const go=async(route,selector)=>{
  await page.goto(base+'#/'+route)
  await page.locator(selector).first().waitFor()
  assert.equal(await page.locator('main').count(),1)
}
const expectFocus=async(selector)=>{
  await page.locator(selector+':focus').first().waitFor()
  const box=await page.locator(':focus').boundingBox()
  assert.ok(box.y>=-1&&box.y<page.viewportSize().height,selector+' top '+box.y)
}
const use=async item=>{
  const target=typeof item==='string'?button(page,item):item
  await target.focus()
  await press('Enter')
}
try {
  await go('study','.sp-feature')
  await press('Tab')
  await expectFocus('.cp-skip')
  await press('Enter')
  await press('Tab')
  await expectFocus('.sp-tabs a')
  await use('Open navigation')
  await expectFocus('#course-menu button.mobile')
  for(let n=0;n<19;n++){
    await press('Tab')
    assert.ok(await page.evaluate(()=>document.activeElement.closest('aside')!==null))
  }
  await use(page.locator('.countdown'))
  await page.locator('dialog').waitFor()
  await press('Escape')
  await page.locator('dialog').waitFor({state:'hidden'})
  await expectFocus('.countdown')
  await press('Escape')
  await expectFocus('header button.mobile')
  await press('/')
  await expectFocus('input[type="search"]')
  await page.keyboard.type('canary')
  await page.locator('dialog a[href="#/study/workshop/canary"]').waitFor()
  await press('Escape')
  await use('Open navigation')
  await page.setViewportSize({width:1366,height:850})
  await page.locator('.workspace:not([inert])').waitFor()
  assert.ok(!await page.locator('aside.open').count())
  await page.setViewportSize({width:568,height:320})
  await go('study/3.4','.sp-walk')
  await use('Next step')
  await expectFocus('.sp-walk button[aria-current]')
  await go('study/3.4/case','.sp-incident')
  const s=incidents['3.4'].steps[0]
  await use(page.locator('.sp-options .sp-choice').nth((s.correct+1)%s.choices.length))
  await use('Check decision')
  await expectFocus('.sp-options [role="status"]')
  await use('Show hint')
  await expectFocus('.sp-hint')
  await use('Return to choices')
  await expectFocus('.sp-options .sp-choice')
  await go('study/3.4/recall','.sp-memory')
  await use('Compare with answer')
  await expectFocus('.sp-memory .sp-why')
  await use('I recalled it')
  await expectFocus('.sp-memory h2')
  await go('study/workshop/dependencies','.pw-picks')
  await use(page.locator('.pw-picks button').first())
  await use('Run original YAML')
  await expectFocus('div[aria-label="Run 1 results"]')
  await go('study/3.4/check','.sp-lesson')
  await use('Start independent check')
  await page.locator('.stem').waitFor()
  const options=page.locator('.option')
  await use(options.first())
  if(await button(page,'Check answer').isDisabled()) await use(options.nth(1))
  await use('Check answer')
  await expectFocus('.feedback')
  await page.reload()
  await expectFocus('.feedback')
  console.log('Keyboard navigation, nested dialogs, hints, recall, workshop results and restored feedback passed')
  for(const [index,m] of missions.entries()) {
    const [width,height]=[[320,700],[1366,850],[568,320],[390,844]][index]
    await page.setViewportSize({width,height})
    await go('study/write/'+m.id,'.expr-editor')
    const editor=page.locator('.expr-editor textarea')
    assert.equal(await editor.inputValue(),m.starter)
    await use('Test condition')
    await page.locator('.expr-trace').waitFor()
    await use('Next run')
    await use('Show all runs')
    assert.equal(await page.locator('.expr-results option').count(),fixtures.length)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await editor.fill('and(succeeded(),')
    await press('Control+Enter')
    await page.locator('#expr-error').waitFor()
    await expectFocus('.expr-editor textarea')
    await use('Show hint')
    await use('See one solution')
    assert.equal(await page.locator('.expr-solution code').textContent(),m.solution)
    await editor.fill(m.solution)
    await press('Control+Enter')
    await page.locator('.expr-success').waitFor()
    assert.equal((await stored(page)).workshops['write-'+m.id].solved,true)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
    await page.reload()
    await editor.waitFor()
    assert.equal(await editor.inputValue(),m.solution)
    await use('Test condition')
    await use('Try from memory')
    assert.equal(await editor.inputValue(),'')
    console.log(m.id,'passed at',width,height)
  }
  assert.deepEqual(errors,[])
} catch(error) {
  console.error(page.url(),errors,await page.evaluate(()=>document.activeElement?.outerHTML?.slice(0,200)))
  await page.screenshot({path:'.tmp/keyboard-failure.png'})
  throw error
} finally {
  await browser.close()
  await server.close()
}
