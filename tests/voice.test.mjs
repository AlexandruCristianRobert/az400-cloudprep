import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'

const file = name=>new URL('../public/'+name,import.meta.url)
const load = name=>JSON.parse(readFileSync(file(name)))
const lessons = load('data/lessons.json')
const bank = load('data/bank.json')

test('each coach turn, feedback, and study lesson has a recorded narrator',()=>{
  const clips = ['matched','compare','reveal','correct','incorrect']
  for(const lesson of lessons) {
    clips.push(lesson.theme)
    lesson.recall.forEach((card,index)=>{
      const key=lesson.theme+'-'+index
      clips.push(key+'-prompt',key+'-answer')
    })
  }
  for(const n of new Set(bank.questions.filter(q=>['single','multiple'].includes(q.kind)).map(q=>q.a.length))) clips.push('choose-'+n)
  for(let i=0;i<Math.max(...bank.questions.map(q=>q.o.length));i++) clips.push('option-'+String.fromCharCode(65+i))
  for(const clip of clips) {
    const bytes=readFileSync(file('voice/'+clip+'.mp3'))
    assert.ok(bytes.length>3500,clip)
    assert.equal(bytes.toString('ascii',0,3),'ID3',clip)
  }
})

test('quiz narration covers every question, choice and explanation in the bank',()=>{
  const styles=statSync(file('voice/heart-v1.bin')).size/(256*4)
  assert.equal(styles,510)
  for(const theme of bank.themes) {
    const voices=load('voice/'+theme.id+'.json')
    for(const question of bank.questions.filter(q=>q.th===theme.id)) {
      const row=voices[question.id]
      assert.equal(row.o.length,question.o.length,question.id)
      assert.equal(new Set(row.o.map(option=>option.join(','))).size,row.o.length,question.id)
      assert.deepEqual(row.why?.map(Boolean),question.why?.map(Boolean),question.id)
      for(const parts of [row.q,row.e,...row.o,...(row.why||[]).filter(Boolean)]) {
        assert.ok(parts.length>0,question.id)
        for(const part of parts) {
          const ids=Buffer.from(part,'base64')
          assert.ok(ids.length>0 && ids.length<styles,question.id)
          assert.ok(ids.some(id=>id>16),question.id)
        }
      }
    }
  }
})
