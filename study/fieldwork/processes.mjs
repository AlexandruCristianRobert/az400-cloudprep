import { chart, code, flow, table, step, solve, retry } from './author.mjs'

export default {
  '1.1': {
    title: 'Find the missing night shift',
    brief: 'A supervisor sees eight hours on the rota but only two in the payroll export. Track the fix from the first report to the file you can safely release.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/boards/github/link-to-from-github?view=azure-devops',
    steps: [
      step(
        'Capture the failure',
        'Add an acceptance check to Azure Boards bug 718. It must catch lost hours and hours credited to the wrong date.',
        'Find the boundary where recorded time disappears. A useful test checks both sides of it.',
        table('Shift 44 · paid hours by day (UTC)', ['Day', 'Rota', 'Export'],
          ['Mon 22–24', '2 h', '2 h'], ['Tue 00–06', '6 h', '0 h']),
        retry('Assert eight hours in total for shift 44.',
          'An export that puts all eight hours on Monday would pass. Check how the shift is split across dates.'),
        solve('Assert two hours on Monday and six on Tuesday.',
          'The test fails on Tuesday with 0 instead of 6. The team can now reproduce the loss and detect a fix that puts all eight hours on the wrong day.'),
        retry('Assert that Monday contains one shift starting at 22:00.',
          'Monday already passes that check. The defect is in the hours carried into Tuesday.')
      ),
      step(
        'Keep the audit open',
        'The new test passes. GitHub is connected to Boards. Choose the PR description that links both items and requests resolution only for the bug on merge.',
        'Read each reference with the word immediately before it. Also check the target branch.',
        table('PR 93 → main (default)', ['Item', 'State', 'Work left'],
          ['718 · Bug', 'Active', 'Merge fix'], ['719 · Audit', 'Active', 'Check old payslips']),
        solve('Fixes AB#718, related to AB#719',
          'Both items link to PR 93. When it merges as c83a2f1, only 718 transitions because the Fixes keyword applies to the next reference. The audit stays active.'),
        retry('Related to AB#718, related to AB#719',
          'Both items gain links. Without a transition keyword the bug will still be active after merge.'),
        retry('Fixes AB#718, fixes AB#719',
          'Both references request transitions. The code fixes future exports, but payroll still has to review earlier payslips.')
      ),
      step(
        'Pick the release file',
        'Production still runs rota-40. Release the exact file built from the merge that passed the overnight check in staging.',
        'A commit identifies source. A build identifies the particular output that was tested.',
        table('Release history · PR 93 merged as c83a2f1', ['File', 'Commit', 'Staging check'],
          ['rota-40', 'd740b20', 'Failed'], ['rota-41', 'c83a2f1', 'Passed'], ['rota-42', 'c83a2f1', 'Pending']),
        solve('Deploy rota-41 and verify its production record.',
          'Production history now shows rota-41. A fresh export returns 2 h and 6 h. Support can trace that result through the tested file and PR to bug 718.'),
        retry('Deploy rota-42 because it uses the same commit.',
          'That rebuild has its own output. Its staging check is pending, so you cannot claim this file passed.'),
        retry('Keep rota-40 and mark the payroll audit complete.',
          'The merged change has not reached that file. The failed check also leaves historical payslips to investigate.')
      )
    ],
    takeaway: 'A link shows which change addressed a report. A test proves the behavior, and deployment history proves which tested file reached users.'
  },

  '1.2': {
    title: 'Account for a reopened repair',
    brief: 'A repair desk promises to finish scanner fixes within ten days of the first report. Its dashboard looks healthy, but stores are escalating repeat failures.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/report/dashboards/cycle-time-and-lead-time?view=azure-devops',
    steps: [
      step(
        'Reconstruct the wait',
        'Choose the elapsed time to report against the promise for ticket 81. All events happened at noon.',
        'Mark the customer’s starting point and the point when the repair was finally complete.',
        flow('Ticket 81 · June', '1 · Created', '4 · Active', '7 · Closed', '9 · Active', '13 · Closed'),
        retry('Report six days, ending at the first closure.',
          'The scanner failed again. Ending on June 7 loses the interval before the repair actually held.'),
        retry('Report nine days, starting at first activation.',
          'June 4 to 13 is cycle time. The store also waited three days for work to begin.'),
        solve('Report twelve days, ending at the final closure.',
          'The ticket misses the promise by two days. Boards counts lead time from June 1 to 13 and cycle time from June 4 to 13, including the closed interval.')
      ),
      step(
        'Choose where to intervene',
        'You can lend one technician to the desk. The table shows all reopened tickets across the desk. Choose where extra capacity can clear a growing queue.',
        'Compare how each band changes. A large but stable count can hide a smaller, rapidly growing backlog.',
        table('Board counts · same time each Friday', ['Stage', 'Jun 6', 'Jun 13', 'Jun 20'],
          ['Intake', '12', '12', '11'], ['Repair', '8', '7', '8'], ['Retest', '2', '5', '9']),
        solve('Help retest repaired scanners before closure.',
          'Retest grew by seven items while repair stayed level. The technician starts with the oldest waiting scanner and records the result before closing it.'),
        retry('Help intake because it has the most items.',
          'Intake shrank by one. Look for the stage where arrivals are outpacing departures across both weeks.'),
        retry('Start more repairs to increase weekly output.',
          'Repair is stable. Feeding more scanners into the downstream queue could lengthen the wait for verification.')
      ),
      step(
        'Check the outcome',
        'The desk adds retest capacity. Can you report that every repair in the new batch met the ten-day promise?',
        'A promise about every item can fail even when the average improves.',
        chart('New batch · final lead times', 'days', { 'Ticket 92': 6, 'Ticket 93': 8, 'Ticket 94': 11, 'Ticket 95': 7 }),
        retry('Mark the batch compliant at an eight-day average.',
          'The mean is eight, but it hides one late repair. Compare each bar with ten days.'),
        retry('Subtract ticket 81’s intake delay from each result.',
          'Each ticket has its own wait, and intake counts toward the store’s promise. Keep the original creation dates.'),
        solve('Report three of four on time and review ticket 94.',
          'Three repairs finish within ten days. Ticket 94 misses by one day, so the desk opens its state history to check where it waited.')
      )
    ],
    takeaway: 'Use final completion for reopened work. Match the clock to the promise, then inspect individual misses and the queues behind them.'
  },

  '1.3': {
    title: 'Publish an honest change log',
    brief: 'The museum guide app is leaving beta. Visitors need every change since the last stable version, including an unlabeled audio fix. Keep internal tooling out of the announcement.',
    source: 'https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes',
    steps: [
      step(
        'Set the comparison',
        'Choose the previous tag for GitHub’s generated notes for v5.0. All tags follow the same branch.',
        'Start with the version already installed by the audience.',
        flow('Guide app history', 'v4.9 · stable', 'Audio fix', 'v5.0-rc.1 · beta', 'New maps', 'v5.0 · ready'),
        solve('Compare v5.0 with v4.9.',
          'The comparison range contains the audio fix and new maps. Both are new to visitors on v4.9. Now check that both appear in the generated draft.'),
        retry('Compare v5.0 with v5.0-rc.1.',
          'The beta already contained the audio fix. That comparison would show only changes made after the beta.'),
        retry('Compare v5.0 with v4.8, the prior stable tag.',
          'That range also repeats the changes visitors received in v4.9. Use the most recent version they actually have.')
      ),
      step(
        'Keep an unlabeled fix visible',
        'The new draft drops the unlabeled fix. PRs marked internal must stay out of every section. Choose the edit to .github/release.yml.',
        'Exclusions set the boundary for the whole change log. Category order determines where unmatched items can go.',
        code('Current grouping', 'changelog:\n  exclude:\n    labels: [internal]\n  categories:\n    - title: Maps\n      labels: [maps]'),
        retry('Remove the exclusion and add an Internal category.',
          'Internal changes would become public, and the unlabeled audio fix would still have no category.'),
        solve('Append an Other category with labels: ["*"].',
          'The generated draft keeps Maps first. The wildcard catches the remaining audio fix, while the global exclusion still hides internal work.'),
        retry('Append an Audio category with labels: [audio].',
          'A category name does not label a PR. This PR has no label, so it would still be absent.')
      ),
      step(
        'Send the announcement once',
        'A GitHub Actions workflow receives release events. Send the announcement only when a stable version is published. Which condition should the job require?',
        'Publication and release maturity are separate properties. Look for a test that rules out both unwanted rows.',
        table('Events arriving at the job', ['Tag', 'Action', 'Prerelease'],
          ['v5.0-rc.1', 'published', 'true'], ['v5.0', 'published', 'false'], ['v5.0', 'edited', 'false']),
        retry('Require published, regardless of release maturity.',
          'Publishing the beta also sends a published event. Check the release’s prerelease flag as well.'),
        retry('Require prerelease = false for any action.',
          'Editing the stable notes would send another announcement. Check the event action too.'),
        solve('Require published and prerelease = false.',
          'Only the stable publication passes both checks. The beta and the later edit send no visitor notification.')
      )
    ],
    takeaway: 'The previous tag sets the audience’s starting point, labels organize the draft, and the event plus release status decide who hears about it.'
  }
}
