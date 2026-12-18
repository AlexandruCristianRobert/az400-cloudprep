import {chart, code, flow, table, highlight} from './evidence.mjs'

export default {
  '3.5': [
    highlight(table('Before preview · App Service', ['Setting', 'Staging', 'Production'],
      ['Version', '19', '18'],
      ['Database', 'OrdersTest', 'OrdersLive'],
      ['Slot setting', 'On', 'On']), 1),
    code('Azure CLI · pause before switching', `az webapp deployment slot swap \\
  --resource-group rg-shop \\
  --name shop-demo \\
  --slot staging \\
  --target-slot production \\
  --action preview`),
    highlight(code('Readiness log · staging slot', `11:02  v19 warmed up
11:03  Connected to OrdersLive
11:03  Read-only schema check
11:03  Missing column DeliveryWindow
11:04  Preview cancelled
11:04  Production still serves v18`), 3),
    table('After migration · production probes', ['Window', 'Errors', 'p95'],
      ['v18 · baseline', '2 of 1,000', '193 ms'],
      ['v19 · first 5 min', '1 of 1,000', '190 ms'],
      ['v19 · next 5 min', '2 of 1,000', '188 ms'])
  ],

  '3.6': [
    table('Migration manifests', ['Release', 'Needs', 'Change'],
      ['41', 'Schema 40', 'Add column'],
      ['42', 'Schema 41', 'Fill rows']),
    highlight(code('YAML · production stage excerpt', `- stage: Production
  lockBehavior: sequential
  jobs:
  - deployment: Rollout
    environment: orders-prod
    # Deployment strategy follows`), 1, 4),
    highlight(code('Run log · shared production lock', `09:01  Run 42 acquired lock
09:01  Need schema 41, found 40
09:01  No writes. Lock released.
09:02  Run 41 migrated 40 → 41
09:07  Run 42 retried on schema 41
09:09  Backfill complete. Schema 42.`), 1, 4),
    highlight(code('YAML · AzureWebApp@1 inputs', `azureSubscription: orders-connection
appType: webApp
appName: orders-prod
deployToSlotOrASE: true
resourceGroupName: rg-orders
slotName: staging
package: $(Pipeline.Workspace)/web/orders.zip`), 3, 5),
    flow('Run 42 · traffic verification', 'Migrate', 'Deploy to staging', 'Smoke test passed', 'Swap slots', '0 of 500 failed')
  ],

  '3.7': [
    table('Audit sample · host and guest', ['Host', 'Azure change', 'Log service'],
      ['pay-06', 'None', 'Automatic'],
      ['pay-07', 'None', 'Manual'],
      ['pay-08', 'None', 'Automatic']),
    chart('Audit only · 60 servers', 'hosts', {
      'Compliant': 52, 'Needs repair': 8
    }),
    highlight(table('Policy assignment · pilot group', ['Property', 'Value'],
      ['Effect', 'DeployIfNotExists'],
      ['Assignment type', 'ApplyAndAutoCorrect'],
      ['Existing hosts', 'Remediation requested'],
      ['Pilot scope', '2 test machines']), 1, 2),
    table('Test machine · service startup', ['Event', 'Before', 'After'],
      ['Enforcement', 'Manual', 'Automatic'],
      ['Test change', 'Automatic', 'Manual'],
      ['Evaluation', 'Manual', 'Automatic'],
      ['Repeat', 'Automatic', 'Automatic'])
  ],

  '3.8': [
    flow('Classic release · existing dependencies', '08:00 build', 'orders.zip', 'Owner approval', 'Production'),
    highlight(code('YAML · fixed UTC+2 business clock', `schedules:
- cron: '0 6 * * *'
  displayName: Morning build
  branches:
    include: [main]
  always: true`), 1, 5),
    table('Parallel trial · same commit 921ad10', ['Evidence', 'Classic', 'YAML'],
      ['Manifest files', '184', '184'],
      ['Tests passed', '240', '240'],
      ['Queue time', '4 min', '1 min'],
      ['Run time', '8 min', '8 min'],
      ['Destination', 'Live', 'Test']),
    code('Cutover log · publication count', `07:42  Classic trigger disabled
07:48  Last classic release finished
07:51  YAML schedule enabled
08:00  Run 843 started
08:09  Published web from run 843
08:10  Live releases for 921ad11 = 1`),
    chart('Retention window from promotion', 'days', {
      'Normal cleanup': 30, 'Production lease': 180
    })
  ],

  '3.9': [
    code('Bicep · regional inputs in main.bicep', `param locations array = [
  'eastus'
  'westus'
  'centralus'
  'westus2'
  'eastus2'
]`),
    highlight(code('Bicep · create one site per region', `module sites 'site.bicep' = [for r in locations: {
  params: { location: r }
}]`), 0, 1),
    table('With @batchSize(2) · 4 min per region', ['Batch', 'Regions', 'Elapsed'],
      ['1', 'eastus, westus', '0–4 min'],
      ['2', 'centralus, westus2', '4–8 min'],
      ['3', 'eastus2', '8–12 min']),
    highlight(code('Azure CLI · preview at the target scope', `az bicep build --file main.bicep
az deployment group what-if \\
  --resource-group rg-pilot \\
  --template-file main.bicep \\
  --parameters @pilot.parameters.json`), 4)
  ]
}
