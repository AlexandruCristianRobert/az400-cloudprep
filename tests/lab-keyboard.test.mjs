import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {studyLab} from '../scripts/lab-links.mjs'

test('imported lab editors leave Tab and Shift+Tab available for navigation',()=>{
  const html=studyLab(`
    Tab / Shift+Tab indent by 2 spaces
    if (e.key === "Tab" && !e.shiftKey){ insert("  "); }
    if (e.key === "Tab" && e.shiftKey){ outdent(); }
    if (e.key === "Tab"){ indent(); }
  `,'yaml-pipelines')
  assert.doesNotMatch(html,/Tab/)
  assert.match(html,/Ctrl\+\]/)
  assert.match(html,/Ctrl\+\[/)
  assert.match(html,/e\.ctrlKey .*e\.key === "\]".*insert\(/)
  assert.match(html,/e\.ctrlKey .*e\.key === "\[".*outdent\(/)
  const labs=new URL('../public/labs/',import.meta.url)
  for(const name of readdirSync(labs).filter(f=>f.endsWith('.html'))){
    const source=readFileSync(new URL(name,labs),'utf8')
    assert.doesNotMatch(source,/Tab (?:\/ Shift\+Tab|inserts|indents)/,name)
    for(const [handler] of source.matchAll(/(?:ed|input)\.addEventListener\("keydown"[\s\S]*?\n\s*\}\);/g)){
      assert.doesNotMatch(handler,/\.key\s*===?\s*['"]Tab['"]/,name)
    }
  }
})
