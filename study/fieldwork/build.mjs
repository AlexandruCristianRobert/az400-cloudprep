import { code, flow, table, step, solve, retry } from './author.mjs'

export default {
  '3.1': {
    title: 'Unblock a clean package restore',
    brief: 'A print SDK works on its author’s laptop. A fresh build of the kiosk app can use only the @Release view of a private Azure Artifacts feed. Prepare a compatible release and prove it restores.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/artifacts/feeds/views?view=azure-devops',
    steps: [
      step(
        'Signal a deprecation',
        'The SDK follows Semantic Versioning. Pick the smallest normal version for the next build, which marks an existing public method as deprecated.',
        'Deprecation warns callers that a method may go away. Which release signals a compatible API change?',
        code('Proposed change since 2.6.4', 'print(page)     → still works, now deprecated\nprintPage(page) → already available, unchanged'),
        retry('Publish 2.6.5 to the base feed.',
          'A patch alone covers a compatible bug fix. Marking public functionality as deprecated requires a larger SemVer change.'),
        retry('Publish 3.0.0 to the base feed.',
          'Removing print would break callers. It still works, so you can communicate the deprecation with a smaller increment.'),
        solve('Publish 2.7.0 to the base feed.',
          'The minor version signals a new deprecation, and the patch resets to zero. Print 2.7.0 appears in @Local for testing.')
      ),
      step(
        'Follow the locked dependency',
        'The lock file names Print 2.7.0 and Ink 1.4.2. After Print is promoted, the clean restore still fails. Keep that pair and the release-only source.',
        'Walk every dependency in the lock file. A developer’s local package cache can conceal missing feed entries.',
        table('Feed inventory', ['Package', 'Validation', 'Views'],
          ['Print 2.7.0', 'Passed', '@Local, @Release'], ['Ink 1.4.2', 'Passed', '@Local'], ['Ink 1.4.3', 'Pending', '@Local']),
        retry('Promote Ink 1.4.3 and refresh the lock file.',
          'That changes the tested pair. The newer Ink has not passed validation, and the current lock still names 1.4.2.'),
        retry('Add @Local as a second source for production.',
          'That bypasses the approval boundary for other packages. Find the missing version in the released set.'),
        solve('Promote the locked Ink 1.4.2 to @Release.',
          'The release view now supplies both locked packages. A fresh agent can restore the same pair that passed validation without a fallback source.')
      ),
      step(
        'Correct a released defect',
        'The kiosk now restores, but a paper-size bug appears. The last good release is still available. Keep kiosks working while the team tests the compatible fix.',
        'Separate the version a consumer selects today from the identity of the next package you publish.',
        flow('Print packages', '2.6.4 · good', '2.7.0 · released', 'Fix · ready for QA'),
        retry('Demote 2.7.0, then promote it after patching.',
          'Azure Artifacts cannot demote a promoted package. Choose a known-good version at the consumer while the correction is tested.'),
        solve('Pin 2.6.4, then test and promote 2.7.1.',
          'Kiosks return to the known-good version. The corrected bytes get their own immutable patch version, so a later lock-file update can be verified.'),
        retry('Delete 2.7.0 and publish the corrected 2.7.0.',
          'Deletion leaves the version reserved. Give the corrected package a fresh version and validate it before promotion.')
      )
    ],
    takeaway: 'A view controls which versions a client sees. A lock file selects versions. A clean restore reveals missing dependencies that a warm cache can hide.'
  },

  '3.2': {
    title: 'Find the missing test results',
    brief: 'A parcel sorter sends overseas orders to the domestic belt. Azure Pipelines shows green checks, yet the routing team cannot find the overseas tests in the run.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/publish-test-results-v2?view=azure-pipelines',
    steps: [
      step(
        'Reproduce the handoff',
        'The parser and router pass in isolation. Add the smallest test that exercises the actual point of disagreement before the next PR merges.',
        'Decide which boundary a mock would hide. The fault happens before any parcel reaches the machinery.',
        code('One captured parcel', 'Scanner output   {"country":"PT"}\nRouter expects   {"countryCode":"PT"}\nMissing field    → domestic belt'),
        retry('Test the router with a hand-built countryCode value.',
          'That fixture already uses the expected field. It bypasses the mismatch produced by the real scanner.'),
        solve('Run scanner output through the real router.',
          'The integration test reproduces the wrong belt assignment. It fails until the two components agree on the field crossing their boundary.'),
        retry('Run a throughput test against a mocked router.',
          'A mock can sustain the target load while accepting the wrong field. Exercise the receiving code with the actual producer’s output.')
      ),
      step(
        'Publish the new evidence',
        'The runner writes TRX even when an assertion fails. Publish only this run’s results with PublishTestResults@2. The search folder is the root shown below.',
        'Choose a parser for the file format and a search pattern narrow enough to exclude earlier runs.',
        code('dotnet test --logger trx · Visual Studio Test format', 'current/local/tests.trx\ncurrent/export/tests.trx\narchive/export/tests.trx\ncurrent/coverage.xml'),
        solve('Use VSTest and current/**/*.trx.',
          'Both current TRX files appear in the Tests tab. The archived pass and the separate coverage file stay out of today’s results.'),
        retry('Use JUnit and current/**/*.trx.',
          'The paths match, but the JUnit parser expects a different format. TRX uses the VSTest option even with another compatible runner.'),
        retry('Use VSTest and **/*.trx.',
          'That includes the archived export results. Restrict the search to this run’s directory before comparing totals.')
      ),
      step(
        'Make each suite count',
        'The publisher has failTaskOnMissingResultsFile and failTaskOnFailedTests enabled. The required build still goes green when one suite silently exits. Close that gap.',
        'A missing-file check asks whether a pattern matched anything. Count how many independent patterns must succeed.',
        table('Next run · fresh directory', ['Suite', 'Exit', 'Report'],
          ['Local', '0', '18 passed'], ['Export', '0', 'Missing'], ['Combined glob', '0', '1 file found']),
        retry('Turn on mergeTestResults for the combined task.',
          'Combining files changes how published results are grouped. A missing suite still contributes no file.'),
        retry('Set failTaskOnFailedTests on the combined task again.',
          'No failed assertion exists in the only file found. The missing export report needs its own presence check.'),
        solve('Publish each suite with its own missing-file check.',
          'The export publisher finds zero files and fails the required build. The local suite can no longer make an absent export suite look healthy.')
      )
    ],
    takeaway: 'Test the real boundary, collect the right files, and check each required suite independently. A passing report proves only what it contains.'
  },

  '3.3': {
    title: 'Route a hardware test safely',
    brief: 'A sensor team uses Azure Pipelines YAML. Community PRs run simulations, while a separately protected pipeline tests reviewed code on a private bench. Only one bench can calibrate the new sensor.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/agents/agents?view=azure-devops',
    steps: [
      step(
        'Restrict access to the bench',
        'A contributor can edit the PR pipeline’s YAML. Keep community checks running and ensure only the reviewed pipeline can use the private pool.',
        'A contributor can change a pool name in a file. Decide where permission to use that pool should be enforced.',
        table('Project · YAML pipelines only', ['Pipeline', 'Code', 'Pool today'],
          ['Simulate', 'Untrusted PRs', 'Hosted'], ['Calibrate', 'Reviewed main', 'Bench'], ['Bench access', 'All pipelines', 'Open']),
        retry('Keep open access and add a comment to Simulate.',
          'A comment cannot stop a PR from selecting Bench. Restrict who can schedule a job on the resource itself.'),
        retry('Route both pipelines to Bench with different demands.',
          'Demands select machines by capability. They do not prevent untrusted code from requesting a privileged machine.'),
        solve('Restrict Bench to Calibrate and keep Simulate hosted.',
          'The pool now rejects a Bench request from Simulate. Reviewed code can still reach the hardware through Calibrate.')
      ),
      step(
        'Select the right revision',
        'Each agent advertises a Probe capability. Calibrate needs revision B exactly. Choose a single demand that also works when a new B bench joins.',
        'An existence check asks whether a key is present. Decide whether this job also depends on the value.',
        table('Bench pool · capabilities', ['Agent', 'Probe', 'State'],
          ['lab-1', 'A', 'Idle'], ['lab-2', 'B', 'Idle'], ['lab-3', 'C', 'Idle']),
        retry('demands: Probe',
          'All three agents have that key. Revision A could receive a job that needs B.'),
        solve('demands: Probe -equals B',
          'The scheduler finds lab-2 by its advertised value. A second B probe can join later without a YAML change.'),
        retry('demands: Agent.Name -equals lab-2',
          'Pinning a machine works today, but ignores another compatible bench when lab-2 is busy.')
      ),
      step(
        'Explain the remaining queue',
        'The pool is authorized and lab-2 is idle. No running work can be interrupted. What is the earliest time calibration can start, ignoring dispatch overhead?',
        'Check the organization’s self-hosted parallel job limit separately from the agent list.',
        table('10:00 · two self-hosted slots', ['Running job', 'Pool', 'Finishes'],
          ['Nightly', 'Build', '10:08'], ['Replay', 'Lab', '10:03']),
        retry('At 10:00, because lab-2 is already idle.',
          'Two other self-hosted jobs occupy both organization slots. The idle bench alone cannot start a third job.'),
        solve('At 10:03, when Replay frees one slot.',
          'Replay ends. Azure Pipelines can now pair one free self-hosted slot with the idle B bench, and calibration starts.'),
        retry('At 10:08, after both running jobs finish.',
          'Calibration needs a single slot. Check the first completion time across the other pools.')
      )
    ],
    takeaway: 'Scheduling has three independent questions. May the pipeline use this pool? Does an idle agent match? Is there a free parallel job slot?'
  }
}
