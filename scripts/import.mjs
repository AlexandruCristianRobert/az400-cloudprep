/**
 * Regenerate the public assets with `node scripts/import.mjs <AZ-400 folder>`.
 * Use only trusted, reviewed local projects. The quizzes and trainers define
 * their content in JavaScript, and vm is not a security sandbox.
 */
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'

const source = process.argv[2]
assert.ok(source, 'Usage: node scripts/import.mjs <AZ-400 folder>')
const read = file => readFileSync(join(source, file), 'utf8').replace(/\r\n/g, '\n')
const assets = new URL('../public/', import.meta.url)
const outputs = new Map()
const inspect = (script, expression) => runInNewContext(script + '\n;' + expression, {}, {
  timeout: 2000, contextCodeGeneration: { strings: false, wasm: false }
})

// Get the taxonomy from the original hub, but refresh each question from
// its source file. The supplementary Bicep quiz is outside the original hub.
const metadata = read('hub/questions.js').match(/window\.AZ400\s*=\s*(\{[\s\S]*\});\s*$/)
const { domains, themes: original } = JSON.parse(metadata[1])
original.push({
  id: '3.9', name: 'Bicep', slug: 'bicep', domain: '3',
  quiz: 'bicep-quiz/index.html', trainer: 'bicep-tutorial/index.html'
})
original.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
const themes = [], questions = []
const ids = new Set(), prompts = new Set()
const links = new Map(original.map(t => [t.trainer, 'labs/' + t.slug]))
links.set('azure-pipelines-tutorial/index.html', 'labs/azure-pipelines')
links.set('bicep-quiz/index.html', 'practice/3.9')

const labNav = `<div class="lab-links">
      <a href="../#/labs" target="_top">← All labs</a>
      <button class="btn menu" id="hideMenu">Close</button>
    </div>`

// On phones the original drawer covers its own opener. Provide an exit that
// doesn't change lessons and prevent tabbing through off-screen links.
const drawer = `const side = $("#side"), menu = $("#menuBtn");
  function showMenu(open) {
    side.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    if (open) $("#hideMenu").focus();
    else menu.focus({preventScroll: true});
  }
  menu.onclick = () => showMenu(true);
  $("#hideMenu").onclick = () => showMenu(false);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && side.classList.contains("open")) showMenu(false);
  });`

const labStyles = `
.lab-links{display:flex;align-items:center;justify-content:space-between;margin:0 8px 12px}
.lab-links a{color:var(--accent);font-size:14px;font-weight:600;text-decoration:none}
.lab-links a:hover{text-decoration:underline}
h2{line-height:1.28;letter-spacing:-.025em}
main{min-width:0;overflow-wrap:anywhere}
main input,main select{max-width:100%}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(max-width:820px){
  aside:not(.open){visibility:hidden}
  aside{width:min(330px,90%);height:100dvh}
  .lab-links .menu{margin:0}
  nav button,.btn,.theme{min-height:40px}
  .btn.small{min-height:32px}
  input,select,textarea{font-size:16px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`

// FNV-1a, as in the original hub. Shuffling options never changes the ID.
function hash(text) {
  let value = 0x811c9dc5
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0), 0x01000193) >>> 0
  return value.toString(36)
}

function importLab(slug, path) {
  let html = read(path)
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  // Only Bicep draws its DOM unconditionally at the bottom of the script.
  const logic = slug === 'bicep' ? script.split('const store = {')[0] : script
  const count = inspect(logic, 'typeof MODULES === "undefined" ? LESSONS.length : MODULES.flatMap(m => m.exercises).length')
  assert.ok(count > 0, path)
  const storage = script.match(/(?:localStorage\.getItem\(|const LS = )"([\w]+:)"/)[1]
  html = html.replaceAll('"' + storage + '"', '"az400:lab:' + slug + ':"')
    .replaceAll(/store\.(get|set)\("solved",/g, 'store.$1("done",')
    .replaceAll(/href="\.\.\/([^"]+)"/g, (_, href) => {
      const route = links.get(decodeURIComponent(href))
      assert.ok(route, 'Unresolved lab link ' + href)
      return 'href="../#/' + route + '" target="_top"'
    })
    .replace('--bg:#f6f7f9', '--bg:#f6f8fc')
    .replace('--text:#1d2330', '--text:#15213a')
    .replace('--accent:#0f6cbd', '--accent:#365df4')
    .replace('--accent-soft:#e6f0fa', '--accent-soft:#edf1ff')
    .replace('<aside id="side">', '<aside id="side">\n    ' + labNav)
    .replace('id="menuBtn"', 'id="menuBtn" aria-controls="side" aria-expanded="false"')
    .replace('$("#menuBtn").onclick = () => $("#side").classList.toggle("open");', drawer)
    .replace('$("#side").classList.remove("open");', 'if (side.classList.contains("open")) showMenu(false);')
    .replace('</style>', labStyles + '</style>')
  assert.ok(html.includes(drawer) && html.includes(labNav), 'Unknown navigation markup in ' + path)
  outputs.set('labs/' + slug + '.html', html)
  return count
}

for (const { id, name, slug, domain, quiz, trainer } of original) {
  assert.match(slug, /^[a-z0-9-]+$/)
  const script = read(quiz).match(/<script id="quiz-data">([\s\S]*?)<\/script>/)[1]
  const { topics, items } = inspect(script, '({ topics: TOPICS, items: QUESTIONS })')
  const exercises = importLab(slug, trainer)
  themes.push({ id, slug, name, domain, quiz: '#/practice/' + id, trainer: 'labs/' + slug + '.html', exercises, topics })
  for (const { t, q, o, a, e, code, lang } of items) {
    const key = slug + ':' + hash(q)
    const normalized = q.toLowerCase().trim()
    assert.ok(!ids.has(key) && !prompts.has(normalized), 'Duplicate question ' + key)
    assert.ok(topics[t] && [q, e, ...o].every(text => text.trim()), key)
    assert.ok(new Set(o).size === o.length && new Set(a).size === a.length, key)
    assert.ok(a.length > 0 && a.length < o.length && a.every(i => Number.isInteger(i) && i >= 0 && i < o.length), key)
    ids.add(key)
    prompts.add(normalized)
    const item = { id: key, th: id, t, q, o, a, e }
    if (code) Object.assign(item, { code, lang: lang || 'bicep' })
    questions.push(item)
  }
}

const extra = importLab('azure-pipelines', 'azure-pipelines-tutorial/index.html')
const total = themes.reduce((sum, theme) => sum + theme.exercises, extra)
outputs.set('data/bank.json', JSON.stringify({ domains, themes, questions }) + '\n')
for (const dir of ['data/', 'labs/']) mkdirSync(new URL(dir, assets), { recursive: true })
for (const [file, contents] of outputs) writeFileSync(new URL(file, assets), contents)
console.log(`${themes.length} quizzes, ${questions.length} questions, ${themes.length + 1} labs, ${total} exercises.`)
