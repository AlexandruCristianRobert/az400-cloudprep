// Preserve the trainer’s normal resume point when opening a specific exercise
// from a study lesson. The address uses a one-based module number.
export function studyLab(html,slug) {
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
