// A deliberately small model for the specific Inspect → Audit example.
// A missing output can never be treated as a successful low-risk scan.
export function evaluateAudit(status,risk) {
  const valid=['high','low'].includes(risk)
  const success=status==='Passed'&&valid
  const high=risk==='high'
  const run=success&&high
  const cause=!valid?'The output is missing. Validate the output and fail Inspect so a broken scan cannot masquerade as low risk.':
    !success?'Inspect failed. A high output alone cannot satisfy the success check.':
    !high?'Inspect succeeded, but low does not match the high-risk condition.':
    'Inspect succeeded and high matches the risk condition. Audit starts.'
  return {success,high,run,cause}
}

// Show the actual selected change, including the lines responsible for a miss.
// Nothing in these examples is executed and the output is completely synthetic.
export function packageTrace(step,index,choice) {
  const base=step.exhibit
  if(!Number.isInteger(choice)||!step.choices[choice]) return {exhibit:base}
  const picked=step.choices[choice].text
  let text=base.text,focus,trace
  if(index===0) {
    if(picked.includes('isOutput=true')) {
      text=text.replace('variable=packageId]', 'variable=packageId;isOutput=true]')
      trace=['Sign','stamp.packageId','pkg-84']
      focus=[4]
    } else if(picked.includes('displayName:')) {
      text+='\n    displayName: packageId'
      trace=['Sign','Local variable','No job output']
      focus=[6]
    } else {
      text=text.replace(/echo "##vso.+/, 'export packageId="$id"')
      trace=['Sign','Shell only','No job output']
      focus=[4]
    }
  } else if(index===1) {
    text=text.replace('package: ?',()=> 'package: '+picked)
    trace=choice===step.correct?['stamp.packageId','package','pkg-84']:
      ['Sign',picked.startsWith('$[')?'Unknown job':'Too early','No package ID']
    focus=[3,7]
  } else {
    text=text.replace('# insert guard here',picked)
    trace=['Empty ID',picked.startsWith('test -z')?'Test passes':'Test fails',
      choice===step.correct?'Exit 1 · stopped':'Latest uploaded']
    focus=[1]
  }
  return {exhibit:{...base,title:['Sign · producer','Send · consumer','Send · input guard'][index],text,focus},trace}
}
