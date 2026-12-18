// These functions are embedded in the standalone YAML trainer on import. Match
// the small set of commands and conditions taught in the exercise as data.
function comparisonGuard(ref,value,requireSuccess) {
  const comma = /\s*,\s*/.source
  const call = (name,a,b) => name+'\\s*\\(\\s*(?:'+a+comma+b+'|'+b+comma+a+')\\s*\\)'
  const eq = call('eq',ref,value)
  const both = call('and',/succeeded\s*\(\s*\)/.source,eq)
  return new RegExp('^(?:'+(requireSuccess ? both : eq+'|'+both)+')$','i')
}

function mainStage({entries},name) {
  const stages = entries.filter(e => e.gen === 'stages[].stage' && valMatch(e.value,name))
  if (stages.length !== 1) return false
  const rules = entries.filter(e => e.gen === 'stages[].condition' && e.it[1] === stages[0].it[1])
  const guard = comparisonGuard(/variables\s*\[\s*'Build\.SourceBranch'\s*\]/.source,"'refs/heads/main'",true)
  return rules.length === 1 && guard.test(rules[0].value)
}

function outputChecks() {
  const ref = /dependencies\.Detect\.outputs\s*\[\s*'check\.changed'\s*\]/.source
  const guard = comparisonGuard(ref,"'true'",false)
  const mapping = new RegExp('^\\$\\[\\s*'+ref+'\\s*\\]$','i')
  const emit = /^(['"])##vso\[task\.setvariable (?:variable=changed;isOutput=true|isOutput=true;variable=changed);?\]true\1;?$/i
  const read = /^[^#\r\n]*\$\(srcChanged\)[^#\r\n]*$/i

  // Keep nested list checks inside the named job. Another job may also
  // have a step called check or a variable called srcChanged.
  function job({entries,src},name) {
    const match = entries.filter(e => e.gen === 'jobs[].job' && valMatch(e.value,name))
    const scoped = match.length === 1 ? entries.filter(e => e.it[0] === 'jobs' && e.it[1] === match[0].it[1]) : []
    return makeApi(scoped,src)
  }
  function prints(api,step,pattern) {
    return ['bash','script','pwsh','powershell'].some(key => {
      const command = /^(pwsh|powershell)$/.test(key) ? /^(?:echo|Write-Host|Write-Output)[ \t]+(.+)$/i : /^echo[ \t]+(.+)$/
      return api.item('jobs[].steps',{...step,[key]:text => {
        const match = command.exec(text.trim())
        return match && pattern.test(match[1])
      }})
    })
  }
  return [
    {l:'Job Detect has a step named check', t:a => job(a,'Detect').h('jobs[].steps[].name','check')},
    {l:'Detect’s check step emits changed=true with isOutput=true', t:a => prints(job(a,'Detect'),{name:'check'},emit)},
    {l:'Job Build depends on Detect', t:a => job(a,'Build').h('jobs[].dependsOn[]?','Detect')},
    {l:"Build requires check.changed to equal 'true', optionally with succeeded()", t:a => {
      const build = job(a,'Build')
      return build.count('jobs[].condition') === 1 && build.h('jobs[].condition',guard)
    }},
    {l:'Build maps srcChanged with the runtime output expression', t:a => {
      const build = job(a,'Build')
      return build.h('jobs[].variables.srcChanged',mapping) || build.item('jobs[].variables',{name:'srcChanged',value:mapping})
    }},
    {l:'Build echoes $(srcChanged)', t:a => prints(job(a,'Build'),{},read)}
  ]
}

function stageConditions(html) {
  const note = '<li>For the stage condition, use <code>and()</code> with two tests. Combine <code>succeeded()</code> and a direct <code>eq()</code> comparison on <code>variables[\'Build.SourceBranch\']</code>. Either argument order works.</li>'
  return html
    .replace(/(\/\* ---- small helpers used by the checks ---- \*\/\n)[\s\S]*?(?=\/\/ "trigger includes branch b")/,
      (_,header)=>header+comparisonGuard.toString()+'\n'+mainStage.toString()+'\n')
    .replace(/(\{id:"(?:eo1|en1|mx1)",[^\n]*\n     q:[\s\S]*?)(\n      <\/ul>)/g,
      (_,prompt,end)=>prompt+(prompt.includes(note)?'':'\n        '+note)+end)
    .replace(/       \{l:"Deploy condition keeps succeeded\(\).*\n       \{l:"…and checks Build\.SourceBranch .*/,'       {l:"Deploy requires success and the full main ref", t:a => mainStage(a,"Deploy")}')
    .replace(/a\.item\("stages", \{stage:"(Production|DeployProd)", condition:v => hasSucc\(v\) && isMainCond\(v\)\}\)/g,'mainStage(a,"$1")')
}

export function fixOutputs(html) {
  return stageConditions(html)
    // In "- bash: |", a sibling such as "name" lines up with "bash".
    // Only lines indented beyond that key belong to the script.
    .replace('if (l.match(/^ */)[0].length > lineCol)', 'if (l.match(/^ */)[0].length > col)')
    // Let the exercise scope nested checks using the existing parse.
    .replace('    src,\n    h: (p, w) => find', '    src, entries,\n    h: (p, w) => find')
    .replace(/(\{id:"ov1",[\s\S]*?\n     checks:)[\s\S]*?(,\n     hint:)/,
      (_,start,end)=>start+'('+outputChecks.toString().replace(/\n(?=.)/g,'\n     ')+')()'+end)
    .replace('Write two jobs:\n      <ul class="tips">\n        <li><code>Detect</code>',
      'Write two jobs. Use one <code>echo</code> command per step. Quote the logging command. Compare the output to the string <code>\'true\'</code> with <code>eq()</code>, alone or alongside <code>succeeded()</code> in <code>and()</code>.\n      <ul class="tips">\n        <li><code>Detect</code>')
    .replace("condition: eq(dependencies.Detect.outputs['check.changed'], 'true')",
      "condition: and(succeeded(), eq(dependencies.Detect.outputs['check.changed'], 'true'))")
    .replace('Conditions read dependency outputs directly; job <code>variables</code> need the runtime expression <code>$[ ]</code> to map them. Here the custom condition replaces <code>succeeded()</code>; add <code>and(succeeded(), …)</code> if Detect could fail but still set the variable.',
      'The condition reads the dependency output directly. Map the output to a job variable with <code>$[ ]</code>. A custom condition replaces the default success check. The example uses <code>and(succeeded(), …)</code> so a failed Detect job cannot start Build even if it already emitted true.')
    .replace('The job-level mapping already shows you the step name. A stage condition uses a different root object (and a longer key) than job variables.',
      'The job-level mapping already shows you the step name. The stage condition includes the job name inside the output key. Where does it go in the job variable mapping?')
    .replace('Job variables in another stage use <code>stageDependencies.Stage.Job.outputs[\'step.var\']</code>. A <b>stage condition</b> is evaluated at stage level, where you use <code>dependencies.Stage.outputs[\'Job.step.var\']</code>.',
      "In the stage condition, <code>dependencies.Build.outputs['Version.setVer.semver']</code> includes the job in the key. Microsoft’s dependency syntax overview also shows <code>stageDependencies</code> for this condition. In the Release job, use <code>stageDependencies.Build.Version.outputs['setVer.semver']</code> with Version outside the key.")
    .replace('the deployment job <code>DeployWeb</code> (strategy <code>runOnce</code>) has a step',
      'the deployment job <code>DeployWeb</code> uses <code>runOnce</code> against an environment without a named resource. It has a step')
    .replace("For <code>runOnce</code> deployment jobs the output key is prefixed with the job name: <code>outputs['DeployWeb.smoke.status']</code>. (For rolling and canary strategies, the prefix is the lifecycle hook and resource name instead.) Same stage, so <code>dependencies</code>, not <code>stageDependencies</code>.",
      "This <code>runOnce</code> job uses <code>outputs['DeployWeb.smoke.status']</code>. A deployment to a specific resource uses <code>Deploy_ResourceName</code> as the prefix. Rolling pairs the hook with a resource name. Canary pairs it with an increment, such as <code>deploy_10</code>. Use <code>dependencies</code> for this same-stage job.")
}
