import {fixOutputs} from './lab-outputs.mjs'

// Lesson 9 asks for a very specific pair of tests on a single step.
// Matching parts independently used to accept a negated status check or
// even conditions spread over two different steps with the same label.
function conditionPattern(comparator) {
  const status=String.raw`succeeded\s*\(\s*\)`
  const comma=String.raw`\s*,\s*`
  const pair=status+comma+comparator+'|'+comparator+comma+status
  return new RegExp('^and\\s*\\(\\s*(?:'+pair+')\\s*\\)$','i')
}
function guardSteps(html) {
  const branch=conditionPattern(String.raw`eq\s*\(\s*variables\s*\[\s*'Build\.SourceBranch'\s*\]\s*,\s*'refs/heads/main'\s*\)`)
  const reason=conditionPattern(String.raw`ne\s*\(\s*variables\s*\[\s*'Build\.Reason'\s*\]\s*,\s*'PullRequest'\s*\)`)
  return html
    .replace(/(l:"'Integration tests' uses and\(succeeded\(\), [^"]+", t:a => ).+?\},\n/,'$1a.item("steps",{displayName:/^integration tests$/i,condition:'+reason+'})},\n')
    .replace(/(l:"'Deploy' uses and\(succeeded\(\), [^"]+", t:a => ).+?\}\n/,'$1a.item("steps",{displayName:/^deploy$/i,condition:'+branch+'})}\n')
    .replace('Use them as the <code>displayName</code> of each step.',
      'Use these exact step names as <code>displayName</code>. For the last two conditions, combine <code>succeeded()</code> with one comparison inside <code>and()</code> on a single line. Use bracket notation for dotted variable names. This exercise checks the specified form.')
    .replace(/Expect a question where a deploy step runs after a failed build\..+?<\/code>\./,
      'A custom condition replaces the default success check. Combine <code>succeeded()</code> with the branch comparison before deploying.')
    .replace('For "always publish test results, even on failure", use <code>succeededOrFailed()</code> or <code>always()</code>.',
      'For reports, <code>succeededOrFailed()</code> excludes cancellation. Use <code>always()</code> when cancellation should also qualify, provided the parent job runs.')
}

// Preserve the trainer’s normal resume point when opening a specific exercise
// from a study lesson. The address uses a one-based module number.
export function studyLab(html,slug) {
  if(slug==='azure-pipelines') html=guardSteps(html)
  if(slug==='yaml-pipelines') html=fixOutputs(html)
  // Keep the editors' two-space shortcuts without intercepting focus navigation.
  html=html.replaceAll('e.key === "Tab" && e.shiftKey','e.ctrlKey && !e.altKey && e.key === "["')
    .replaceAll(/e\.key === "Tab"(?: && !e\.shiftKey)?/g,'e.ctrlKey && !e.altKey && e.key === "]"')
    .replaceAll('Tab / Shift+Tab indent by 2 spaces','Ctrl+] indents by 2 spaces · Ctrl+[ unindents')
    .replaceAll(/Tab (?:inserts|indents by) 2 spaces/g,'Ctrl+] inserts 2 spaces')
    .replace('<textarea id="editor" spellcheck="false"></textarea>',
      '<textarea id="editor" spellcheck="false" aria-label="Answer editor"></textarea>\n      <small>Ctrl+] inserts 2 spaces</small>')
  const jump='Number(new URLSearchParams(location.search).get("module"))'
  html=html.replace(/let current = Math.min\(store.get\("current", 0\), (MODULES|LESSONS).length - 1\);/,
    (line,list)=>'const requestedModule = '+jump+';\n'+(slug==='bicep'?'':'  ')+
      'let current = Number.isInteger(requestedModule) && requestedModule > 0 && requestedModule <= '+list+'.length ? requestedModule - 1 : Math.min(store.get("current", 0), '+list+'.length - 1);')
  // Examples use the legacy GitHub.com subject format on purpose.
  if(slug==='identity-access'||slug==='secrets') {
    const intro='These exercises use an older GitHub.com repository with the original name-based subject. Repositories created, transferred or renamed after July 15, 2026 use immutable IDs by default, for example <code>repo:contoso@123/shop@456:environment:production</code>. Older repositories may opt in. Always match the actual <code>sub</code> in the token.'
    html=html.replace('It depends on how the job runs:',intro+' The job context determines the suffix.')
      .replace('that identifies what may sign in:', 'that identifies what may sign in. '+intro)
      .replace('GitHub builds the <code>sub</code> claim as','For this older repository, the <code>sub</code> claim uses')
      .replace('Repository <code>contoso/shop</code>. Fill','The older repository <code>contoso/shop</code> uses name-based subjects. Fill')
      .replace('Repository <code>contoso/web</code>. Match','The older repository <code>contoso/web</code> uses name-based subjects. Match')
      .replace('Complete the command that lets jobs using the <code>production</code>','Use the legacy name-based subject. Complete the command that lets jobs using the <code>production</code>')
      .replace("the federated credential's subject must be <code>repo:OWNER/REPO:environment:production</code>", "match the environment subject, <code>repo:OWNER/REPO:environment:production</code> for this legacy format")
      .replace('A GitHub workflow deploys to Azure. Requirements:', 'A GitHub workflow in an older repository with name-based subjects deploys to Azure. Requirements:')
  }
  return html
}
