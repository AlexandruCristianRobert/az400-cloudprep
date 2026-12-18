import test from 'node:test'
import assert from 'node:assert/strict'
import guides from '../study/guides/index.mjs'
import exhibits from '../study/exhibits/index.mjs'
import predictions from '../study/predictions.mjs'

// Check the target reveal and the selected answer independently of option order.
const expected = {
  '1.1': [/AB#904/, /Only the Boards item/],
  '1.2': [/Skipped/, /Hold at 93\.75%/],
  '1.3': [/Already seen/, /Two tickets/],
  '2.1': [/Payment contract failed/, /combined payment test fails/],
  '2.2': [/Contractor/, /fetch the fonts/],
  '3.1': [/Worker 2/, /reads the saved copy/],
  '3.2': [/32 · 80%/, /Two lines/],
  '3.3': [/compiler seats/, /Two builds/],
  '3.5': [/Missing column/, /missing in OrdersLive/],
  '3.6': [/slotName: staging/, /In the staging slot/],
  '3.7': [/Evaluation/, /Restore Automatic, then leave/],
  '3.8': [/Production lease/, /Only the ZIP from run 843/],
  '3.9': [/@batchSize\(2\)/, /Starts at 8 min, finishes at 12/],
  '4.1': [/Day 15/, /grant is gone/],
  '4.2': [/SIGNING_PIN/, /Only the certificate file path/],
  '4.3': [/AdvancedSecurity-Codeql-Analyze/, /security check blocks/],
  '5.1': [/In progress/, /Ten incidents/],
  '5.2': [/File write/, /260 ms/]
}

test('every guide except the separate YAML case gets one original prediction', () => {
  const topics = Object.keys(guides).filter(topic => topic !== '3.4').sort()
  assert.deepEqual(Object.keys(predictions).sort(), topics)
  assert.deepEqual(Object.keys(expected).sort(), topics)
  const questions = Object.values(predictions).map(p => p.question)
  assert.equal(new Set(questions).size, topics.length)
  for (const guide of Object.values(guides)) assert.ok(!questions.includes(guide.question))
})

for (const [topic, prediction] of Object.entries(predictions)) {
  test(topic + ' asks before its matching reveal and explains each prediction', () => {
    const { index, question, options, correct } = prediction
    const steps = guides[topic].walkthrough
    assert.ok([steps.length - 2, steps.length - 1].includes(index))
    assert.ok(steps[index].action && steps[index].why)
    const reveal = exhibits[topic][index]
    const [evidence, answer] = expected[topic]
    assert.ok(reveal)
    assert.match(JSON.stringify(reveal), evidence)
    assert.match(question, /\S.+\?$/)
    assert.ok([2, 3].includes(options.length))
    assert.ok(Number.isInteger(correct) && correct >= 0 && correct < options.length)
    assert.equal(new Set(options.map(o => o.label)).size, options.length)
    assert.equal(new Set(options.map(o => o.feedback)).size, options.length)
    options.forEach(({ label, feedback }, i) => {
      assert.ok(label.trim() && feedback.trim() && feedback !== label)
      assert.equal(answer.test(label), i === correct, label)
    })
  })
}

test('numeric predictions follow the revealed test counts, batches and request spans', () => {
  const reveal = topic => exhibits[topic][predictions[topic].index]
  const selected = topic => predictions[topic].options[predictions[topic].correct].label
  const rows = reveal('1.2').rows
  const ran = rows.filter(row => row[2] === 'Yes').reduce((n, row) => n + Number(row[1]), 0)
  const passed = Number(rows.find(row => row[0] === 'Passed')[1])
  assert.equal(selected('1.2'), 'Hold at ' + 100 * passed / ran + '%')

  const [start, finish] = reveal('3.9').rows.at(-1)[2].replace(' min', '').split('–')
  assert.equal(selected('3.9'), 'Starts at ' + start + ' min, finishes at ' + finish)

  const [request, receipt, write] = reveal('5.2').rows.map(row => parseInt(row[2], 10))
  assert.ok(request >= receipt && receipt >= write && write >= 700)
  const outsideReceipt = request - receipt
  const fasterReceipt = (receipt - write) + (write - 700)
  assert.equal(selected('5.2'), (outsideReceipt + fasterReceipt) + ' ms')
})
