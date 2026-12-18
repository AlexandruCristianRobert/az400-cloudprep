import {chart, code, flow, table, highlight} from './evidence.mjs'

export default {
  '1.1': [
    table('Offline maps · project view', ['Item', 'Owner', 'Priority'],
      ['maps #73', 'Rae', 'High'],
      ['web #19', 'Lei', 'Normal'],
      ['mobile #22', 'Sam', 'Low']),
    code('Draft pull request · north/web', `Related to north/maps#73

Offline test
- [x] Web opens a saved route
- [ ] Mobile opens the same route

Review requested from north/mobile`),
    highlight(table('Issue 73 · linked activity', ['Change', 'Target', 'Issue'],
      ['Web #24', 'main', 'Open'],
      ['Mobile #31', 'main', 'Closed']), 1),
    table('Two records · one release', ['Record', 'After merge', 'After rollout'],
      ['Issue 73', 'Done', 'Done'],
      ['AB#904', 'Active', 'Closed'])
  ],

  '1.2': [
    highlight(table('Active bugs · same sprint', ['Viewer', 'Assigned to me', 'Team'],
      ['Jo', '3', '8'],
      ['Lin', '2', '8'],
      ['Manager', '0', '8']), 2),
    table('Azure Boards · shared flat list', ['Field', 'Filter'],
      ['Work Item Type', '= Bug'],
      ['State', '= Active'],
      ['Area Path', 'Under Shop\\East'],
      ['Iteration Path', '= @CurrentIteration']),
    chart('East · active bugs by owner', 'bugs', {
      Jo: 3, Lin: 2, Unassigned: 3
    }),
    highlight(table('Test run · 100 planned', ['Result', 'Tests', 'Executed'],
      ['Passed', '90', 'Yes'],
      ['Failed', '6', 'Yes'],
      ['Skipped', '4', 'No']), 2)
  ],

  '1.3': [
    highlight(table('Webhook log · published release', ['Received', 'Delivery', 'Ticket'],
      ['10:12:00', '9af2…', 'SUP-301'],
      ['10:12:27', '9af2…', 'SUP-302']), 0, 1),
    code('PostgreSQL · one row per delivery', `CREATE TABLE release_inbox (
  delivery_id UUID PRIMARY KEY,
  payload JSONB NOT NULL
);

INSERT INTO release_inbox VALUES ($1, $2)
ON CONFLICT (delivery_id) DO NOTHING;`),
    table('Receiver test · replay and new release', ['Delivery', 'Inbox', 'Ticket'],
      ['9af2…', 'Stored', 'SUP-301'],
      ['9af2… again', 'Already seen', 'SUP-301'],
      ['a20d…', 'Stored', 'SUP-302']),
    flow('Published release · handoff', 'GitHub', 'Inbox saved', '202 returned', 'Worker creates ticket')
  ],

  '2.1': [
    table('Required check · payments', ['Revision', 'Base', 'Result'],
      ['PR 12', 'main', 'Passed'],
      ['PR 13', 'main', 'Passed'],
      ['Group', 'main + 12 + 13', 'Waiting']),
    highlight(code('.github/CODEOWNERS · main branch', `*           @north/platform
/payments/  @north/payments

# Changed file
# payments/refund.ts`), 1),
    highlight(code('YAML · GitHub Actions workflow', `on: [pull_request, merge_group]
jobs:
  payments:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v6
    - run: ./test-payments.sh`), 0),
    code('Merge queue · combined test log', `14:10  Group includes #12 and #13
14:11  Expected amount, received total
14:11  Payment contract failed
14:24  #13 updated and reviewed
14:26  New group passed
14:27  Merged into main`)
  ],

  '2.2': [
    code('Git · initial checkout in Bash', `git clone --filter=blob:none --sparse \\
  https://git.example/north/design.git design
cd design
git config --get remote.origin.partialclonefilter
# blob:none`),
    highlight(code('Git · paths in the working tree', `git sparse-checkout set icons shared
git sparse-checkout add fonts
git sparse-checkout list
fonts
icons
shared`), 3, 4, 5),
    code('Git LFS · verify the staged design', `git lfs install
git lfs track "*.psd"
git add .gitattributes icons/logo.psd
git lfs ls-files
# 428a2776b9 * icons/logo.psd`),
    table('Access test · approved icon package', ['Identity', 'Icons v3', 'Source'],
      ['Designer', 'Read', 'Write'],
      ['Contractor', 'Read', 'Denied'])
  ]
}
