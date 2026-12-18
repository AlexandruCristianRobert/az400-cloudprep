export default {
  '3.4': {
    question: 'The scanner found a risky change. Why is the audit job missing from the run?',
    principle: 'Azure Pipelines turns a text file written in YAML into a plan before it runs any scripts. A template decides which jobs appear in that plan. A condition decides whether a planned job starts. To act on a scanner’s result, keep the job in the plan and check the result when the job is ready to run.',
    walkthrough: [
      {
        label: 'Read the plan',
        action: 'Look at the jobs in the Verify stage. Inspect ran and printed `risk=high`. Audit is absent. A template wraps its definition in `${{ if eq(variables.risk, \'high\') }}`.',
        why: 'At template expansion time the scanner had yet to run. The comparison failed and Azure left Audit out. A skipped job would still appear in the plan.'
      },
      {
        label: 'Publish the result',
        action: 'In Inspect, give the Bash step `name: scan`. For this high-risk test case, have it run `echo "##vso[task.setvariable variable=risk;isOutput=true]high"`.',
        why: 'A plain log line only reaches the reader. The agent recognizes this logging command and records risk as an output of the named step.'
      },
      {
        label: 'Make the handoff explicit',
        action: 'Keep Audit in the same stage, remove the template guard and give Audit `dependsOn: Inspect`. Set its `condition` to `and(succeeded(), eq(dependencies.Inspect.outputs[\'scan.risk\'], \'high\'))`.',
        why: 'The dependency makes Audit wait. Its condition can now read the completed job’s output. Including `succeeded()` preserves the usual success requirement when you supply a custom condition.'
      },
      {
        label: 'Test the failure path',
        action: 'Try three runs. A successful high-risk scan starts Audit. A successful low-risk scan skips it. A scanner failure blocks it. Make Inspect fail if it returns an unrecognized or missing risk value.',
        why: 'An empty value also fails the comparison. Without input validation, a broken scanner could silently follow the low-risk path.'
      }
    ],
    comparisons: [
      { option: 'Template expression', when: 'Use `${{ parameters.region }}` to choose a template input before jobs start.', limit: 'It cannot see the scanner’s eventual output.' },
      { option: 'Runtime expression', when: 'Use `$[ dependencies.Inspect.outputs[\'scan.risk\'] ]` as the entire value of a variable in a dependent job.', limit: 'The producer must expose a named output and finish first.' },
      { option: 'Macro', when: 'Use `$(Build.BuildId)` in a task input just before that task runs.', limit: 'A macro alone cannot transfer a variable between jobs.' },
      { option: 'Stage output', when: 'Inside a job in a later dependent stage, map `$[ stageDependencies.Verify.Inspect.outputs[\'scan.risk\'] ]`.', limit: 'This form needs the stage name as well as the job and step.' },
      { option: 'Template or task group', when: 'Share YAML steps through a template. Share steps in a classic designer pipeline through a task group.', limit: 'A variable group supplies values to pipelines. It cannot define their sequence of steps.' }
    ],
    sources: [
      { name: 'Azure Pipelines expressions and dependencies', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/expressions?view=azure-devops' },
      { name: 'Publish variables from scripts', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/set-variables-scripts?view=azure-devops' },
      { name: 'Job and stage conditions', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/conditions?view=azure-devops' },
      { name: 'Reusable YAML templates', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/templates?view=azure-devops' }
    ],
    transfer: ['cp-runtime-structure', 'cp-output-job', 'cp-expression-time', 'cp-stage-result', 'cp-condition-regression']
  }
}
