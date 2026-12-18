import {chart, code, flow, table, highlight} from './evidence.mjs'

export default {
  '4.1': [
    highlight(table('Access request · Mara', ['Check', 'Observed'],
      ['Organization', 'North'],
      ['Private project', 'Billing'],
      ['Boards', 'Opens'],
      ['Repos', 'Unavailable']), 3),
    table('User settings · effective access', ['Setting', 'Before', 'After'],
      ['Access level', 'Stakeholder', 'Basic'],
      ['Repo Read', 'Allow', 'Allow'],
      ['Source visible', 'No', 'Yes']),
    highlight(table('Temporary reviewers · billing-api', ['Operation', 'Effective access'],
      ['Read', 'Allowed'],
      ['Contribute', 'No grant'],
      ['Force push', 'No grant'],
      ['Manage access', 'No grant']), 0),
    table('Two-week review · access tests', ['Operation', 'Day 1', 'Day 15'],
      ['Read billing-api', 'Pass', 'Denied'],
      ['Push to main', 'Denied', 'Denied'],
      ['Read payroll', 'Denied', 'Denied'])
  ],

  '4.2': [
    highlight(table('Linked group · no secret values', ['Name', 'Vault', 'Mapped'],
      ['PartnerToken', 'Version 4', 'Yes'],
      ['SigningPin', 'Version 1', 'No']), 1),
    table('release-secrets · permission checks', ['Resource', 'Authorized user'],
      ['Service connection', 'Signing pipeline'],
      ['Vault secrets', 'Connection identity'],
      ['Variable group', 'Signing pipeline']),
    highlight(code('YAML · approved signing job', `- task: DownloadSecureFile@1
  name: cert
  inputs:
    secureFile: release.pfx
- script: ./check-certificate.sh
  env:
    CERT_FILE: $(cert.secureFilePath)`), 1, 6),
    highlight(code('YAML · signing step after download', `- script: ./sign-package.sh
  env:
    CERT_FILE: $(cert.secureFilePath)
    SIGNING_PIN: $(SigningPin)
- script: ./verify-signature.sh`), 3)
  ],

  '4.3': [
    table('Build 183 · revision 542cad1', ['Image', 'Digest prefix', 'Used by'],
      ['Compiler', 'b79e12', 'Build job'],
      ['Runtime', 'a81c24', 'Live pods']),
    highlight(code('YAML · steps inside the build container', `- uses: actions/checkout@v6
- uses: github/codeql-action/init@v4
  with:
    languages: csharp
    build-mode: manual
- run: dotnet build
- uses: github/codeql-action/analyze@v4`), 4, 5),
    highlight(table('Production · runtime digest prefixes', ['Point in time', 'Registry', 'Live pods'],
      ['Before patch', 'a81c24', 'a81c24'],
      ['After rebuild', 'e07b94', 'a81c24'],
      ['After rollout', 'e07b94', 'e07b94']), 1),
    flow('Defender · trace the exposed service', 'Public site', 'Pod image a81c24', 'Build 183', 'north/checkout'),
    highlight(code('YAML · Azure Repos validation steps', `- task: AdvancedSecurity-Codeql-Init@1
  inputs: { languages: csharp }
- script: dotnet build
- task: AdvancedSecurity-Dependency-Scanning@1
- task: AdvancedSecurity-Codeql-Analyze@1
  inputs: { WaitForProcessing: true }`), 0, 4)
  ],

  '5.1': [
    table('Night shift · event history', ['Time', 'Signal', 'Result'],
      ['01:55', 'Live probe', 'Healthy'],
      ['02:00', 'Inventory build', 'Failed'],
      ['02:05', 'Live probe', 'Healthy']),
    highlight(code('GitHub · selected webhook fields', `{
  "action": "completed",
  "workflow_run": {
    "name": "Inventory",
    "conclusion": "failure"
  }
}`), 1, 4),
    chart('Build incidents · GitHub Project', 'issues', {
      'Open': 7, 'In progress': 3, 'Resolved': 12
    }),
    flow('Live error alert · incident 184', 'Rule fired', 'Action group', 'Logic App', 'Boards #812')
  ],

  '5.2': [
    highlight(code('KQL · unsampled payment requests', `AppRequests
| where TimeGenerated > ago(1h)
| where Name == "POST /pay"
| summarize Calls = count(),
    P95ms = percentile(DurationMs, 95)
    by bin(TimeGenerated, 5m)
| order by TimeGenerated asc`), 4, 5),
    table('Two complete five-minute windows', ['Signal', '10:00', '10:05'],
      ['Users', '448', '452'],
      ['Payments', '500', '1,000'],
      ['Calls per user', '1.12', '2.21'],
      ['p95 latency', '220 ms', '970 ms']),
    highlight(table('Receipt worker · same intervals', ['Signal', '10:00', '10:05'],
      ['Processor', '35%', '35%'],
      ['Free memory', '4.1 GB', '4.0 GB'],
      ['Write latency', '3 ms', '80 ms'],
      ['Disk queue', '1', '19'],
      ['Round trip', '9 ms', '9 ms']), 2, 3),
    table('Trace 71b… · nested spans', ['Span', 'Starts at', 'Duration'],
      ['POST /pay', '0 ms', '960 ms'],
      ['Receipt call', '80 ms', '780 ms'],
      ['File write', '110 ms', '714 ms'])
  ]
}
