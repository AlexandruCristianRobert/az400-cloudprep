import assert from 'node:assert/strict'

export const key='cloudprep.az400.v2'
export const stored=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
export const button=(page,name)=>page.getByRole('button',{name,exact:true})

export async function answer(page,item,q,correct=true) {
  let choices=[...q.a]
  if(!correct) {
    if(q.kind==='sequence'||q.kind==='match') choices.reverse()
    else choices[0]=item.order.find(n=>!q.a.includes(n))
  }
  if(q.kind==='match') {
    for(const [index,n] of choices.entries()) await page.locator('.cp-matches select').nth(index).selectOption(String(n))
  } else {
    for(const n of choices) await page.locator('.option').nth(item.order.indexOf(n)).click()
  }
  const {active}=await stored(page)
  assert.deepEqual(active.items[active.index].selected,choices,q.id)
}
