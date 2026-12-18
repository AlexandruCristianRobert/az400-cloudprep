import {chart, code, flow, table, highlight} from './evidence.mjs'

export default {
  '3.1': [
    highlight(table('Billing · clean restore', ['Version', 'In feed', 'Result'],
      ['3.1.0', 'Saved', '200 OK'],
      ['3.1.1', 'Upstream only', '403 Forbidden']), 1),
    table('Feed roles · billing build', ['Role', 'Save upstream', 'Publish own'],
      ['Reader', 'No', 'No'],
      ['Collaborator', 'Yes', 'No'],
      ['Publisher', 'Yes', 'Yes']),
    code('Log · two clean workers', `Worker 1   Collaborator
GET format-money@3.1.1    200
Feed       Saved from upstream
Worker 2   Reader
GET format-money@3.1.1    200
Source     Billing feed`),
    highlight(code('YAML · artifact steps in separate jobs', `# Build job
- publish: dist
  artifact: web
# Deployment job in the same run
- download: current
  artifact: web`), 2, 4, 5)
  ],

  '3.2': [
    chart('Verify · coverage against policy', '%', {
      'Whole service': 91, 'Changed lines': 65, 'Required': 80
    }),
    highlight(code('YAML · ci.runsettings collects coverage', `- task: UseDotNet@2
  inputs: { version: '10.x' }
- script: dotnet test --settings ci.runsettings
- task: PublishCodeCoverageResults@2
  inputs:
    summaryFileLocation: '**/coverage.cobertura.xml'
    failIfCoverageEmpty: true`), 3, 6),
    highlight(code('azurepipelines-coverage.yml', `coverage:
  status:
    comments: on
    diff:
      target: 80%`), 3, 4),
    table('Coverage · 40 changed lines', ['Test added', 'Covered', 'Status'],
      ['None', '26 · 65%', 'Blocked'],
      ['Bad currency', '30 · 75%', 'Blocked'],
      ['Refund edge', '32 · 80%', 'Passed'])
  ],

  '3.3': [
    table('GitHub · repository access', ['Repository', 'App installed', 'Check'],
      ['north/orders', 'Yes', 'Passed'],
      ['north/tools', 'No', 'Absent']),
    highlight(code('YAML · hosted validation pipeline', `trigger: [main]
pr:
  branches:
    include: [main]
pool: { vmImage: ubuntu-latest }
steps:
- script: ./check.sh`), 0, 1),
    highlight(code('YAML · protected compiler pipeline', `trigger: [main]
pr: none
# Pool check allows only refs/heads/main
pool:
  name: CompilerFarm
steps:
- script: ./compile.sh`), 1, 2),
    highlight(table('Parallel work · two compiler seats', ['Machine', '0–8 min', '8–16 min'],
      ['Worker 1', 'Job A', 'Job C'],
      ['Worker 2', 'Job B', 'Job D'],
      ['Worker 3', 'Idle', 'Idle']), 2),
    flow('Image promotion · build 842', 'Image v12', 'Pilot v13', 'Compare output', 'Roll out v13')
  ],

  '3.4': [
    highlight(code('YAML · original jobs in Verify', `jobs:
- job: Inspect
  steps:
  - bash: echo "risk=high"
- \${{ if eq(variables.risk, 'high') }}:
  - job: Audit
    steps: [{ script: ./audit.sh }]`), 4),
    highlight(code('YAML · Inspect steps for a test run', `- bash: |
    risk=high
    key='variable=risk;isOutput=true'
    echo "##vso[task.setvariable $key]$risk"
  name: scan`), 2, 4),
    highlight(code('YAML · replacement Audit job', `- job: Audit
  dependsOn: Inspect
  condition: >-
    and(succeeded(),
    eq(dependencies.Inspect.outputs['scan.risk'],
    'high'))
  steps: [{ script: ./audit.sh }]`), 1, 4),
    table('Verify · run history', ['Inspect', 'Output', 'Audit'],
      ['Passed', 'high', 'Run'],
      ['Passed', 'low', 'Skip'],
      ['Failed', 'high', 'Skip'],
      ['Failed', 'Missing', 'Skip'])
  ]
}
