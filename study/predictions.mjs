// The index selects the walkthrough step whose evidence is still hidden.
// Topic 3.4 has its own interactive YAML prediction.
const outcome = (label, feedback) => ({ label, feedback })

export default {
  '1.1': {
    index: 3,
    question: 'The connected mobile PR also mentions active Boards item AB#904 in its description. Which record stays open after the merge?',
    options: [
      outcome('Neither record stays open', 'The closing keyword targets the GitHub issue. A plain Boards reference links the change without requesting a state transition.'),
      outcome('Only the Boards item stays open', 'Closes targets north/maps#73. AB#904 links the deployment record, so the release team can close it after checking production.'),
      outcome('Only the GitHub issue stays open', 'The qualified issue reference works across repositories. The separate Boards ID carries no instruction to close it.')
    ],
    correct: 1
  },
  '1.2': {
    index: 3,
    question: 'Of 100 planned tests, 90 passed, 6 failed and 4 were skipped. The release needs 95% of executed tests to pass. What happens?',
    options: [
      outcome('Hold at 93.75%', 'Only 96 tests ran. Dividing 90 passes by 96 gives 93.75%, below the release threshold.'),
      outcome('Hold at 90%', 'That divides by all 100 planned tests. The release policy excludes the four that never ran.'),
      outcome('Release at 96%', 'The 96% figure measures how many tests ran. Six of those executed tests failed.')
    ],
    correct: 0
  },
  '1.3': {
    index: 2,
    question: 'A worker crashes just after creating a ticket. The service deduplicates by delivery ID. After one retry and one new release, how many tickets exist?',
    options: [
      outcome('Three tickets', 'There were three attempts. The retry carries the same ID as the first attempt, so the ticket service returns the original ticket.'),
      outcome('Two tickets', 'The retry finds the first ticket by its delivery ID. The next release has a new ID, so the service creates a second ticket.'),
      outcome('One ticket', 'The retry reuses the first ticket, but the new release has a different delivery ID and gets its own ticket.')
    ],
    correct: 1
  },
  '2.1': {
    index: 3,
    question: 'PR 12 adds a test requiring the field amount. PR 13 renames that field to total. Both pass alone. What happens when the merge queue tests them together?',
    options: [
      outcome('The earlier passes satisfy the check', 'Each passing result belongs to a different revision. The queue needs a new result for the combined code.'),
      outcome('The queue waits for a merge to main', 'The merge_group trigger runs on a temporary revision before main changes. The test can catch the conflict there.'),
      outcome('The combined payment test fails', 'The group contains both the new assertion and the renamed field. Restore compatibility and test the rebuilt group.')
    ],
    correct: 2
  },
  '2.2': {
    index: 3,
    question: 'A contractor has Read on the design repository. Their sparse checkout shows only icons. What happens if they run git sparse-checkout add fonts?',
    options: [
      outcome('Git can fetch the fonts too', 'The sparse selection controls the working tree. Grant access to an icons-only package or repository to enforce the boundary.'),
      outcome('Git denies access to fonts', 'The contractor already has repository Read. The local folder selection can change without another permission grant.')
    ],
    correct: 0
  },
  '3.1': {
    index: 2,
    question: 'A Collaborator just saved 3.1.1 from upstream. The public registry goes offline. Can a fresh worker with Feed Reader restore 3.1.1 from the internal feed?',
    options: [
      outcome('No, it must contact the public source', 'The feed retained the package contents. It can serve the saved version during an upstream outage.'),
      outcome('No, it also needs Collaborator', 'Collaborator was needed to save a new upstream version. The next request reads an existing copy.'),
      outcome('Yes, it reads the saved copy', 'A clean worker has no local copy. Its successful read from the internal feed confirms the version was saved there.')
    ],
    correct: 2
  },
  '3.2': {
    index: 3,
    question: 'Verify covers 26 of 40 changed lines. A new test reaches four more of those 40. How many more lines must run to reach 80%?',
    options: [
      outcome('Two lines', 'The test raises coverage to 30 of 40, or 75%. Two more distinct lines bring it to the required 32.'),
      outcome('Six lines', 'Six was the original gap from 26 to 32. The new test has already closed four of those six.'),
      outcome('No more lines', 'The service-wide 91% cannot satisfy the changed-line rule. The new result is 30 of 40, still below 80%.')
    ],
    correct: 0
  },
  '3.3': {
    index: 3,
    question: 'Four independent builds each take 8 minutes. With 3 agents, 2 parallel job slots, 2 compiler licenses and no delays, how many finish by minute 8?',
    options: [
      outcome('Three builds', 'Three machines are available, but a third build would need another parallel job slot and another license.'),
      outcome('Two builds', 'Each build needs an agent, a slot and a license at the same time. Two run now, then the remaining two finish at minute 16.'),
      outcome('One build', 'The builds can run independently. Both slots have a matching machine and a compiler license.')
    ],
    correct: 1
  },
  '3.5': {
    index: 2,
    question: 'Version 19 needs DeliveryWindow. Only OrdersTest has that column. During the paused swap preview, what does a read-only probe on staging find?',
    options: [
      outcome('The column exists in OrdersTest', 'That was true before the preview. Warm-up applies the production slot’s connection to the staging build.'),
      outcome('The column is missing in OrdersLive', 'The staging probe now reaches the live database. Cancel the preview while customers still use version 18.'),
      outcome('The column is created in OrdersLive', 'A swap changes the candidate’s settings during warm-up. It does not run a database migration.')
    ],
    correct: 1
  },
  '3.6': {
    index: 3,
    question: 'Run 42 targets the orders-prod environment. AzureWebApp@1 enables slot deployment and selects staging. Where does the ZIP land before the swap?',
    options: [
      outcome('In the production slot', 'The environment controls checks and locking. Its name cannot override the destination selected by the deployment task.'),
      outcome('In both slots', 'The task deploys the package to one selected slot. Moving traffic is a separate action.'),
      outcome('In the staging slot', 'The environment controls access. The task selects staging, and customers stay on the old slot until the switch.')
    ],
    correct: 2
  },
  '3.7': {
    index: 3,
    question: 'The pilot now enforces automatic service startup with ApplyAndAutoCorrect. You change it to Manual. What should the next two successful evaluations do?',
    options: [
      outcome('Restore Automatic, then leave it alone', 'The first evaluation corrects the drift. The second finds the intended setting already present, so no change is needed.'),
      outcome('Report Manual twice without fixing it', 'Audit would report the mismatch. The pilot has an active correction policy, so the local agent can restore the setting.'),
      outcome('Wait for a new VM deployment', 'The agent evaluates settings inside the existing machine. It can correct the service without redeploying the VM.')
    ],
    correct: 0
  },
  '3.8': {
    index: 4,
    question: 'Two runs finish today. Cleanup removes unprotected runs after 30 days. Only run 843 gets a 180-day lease. Which ZIP remains on day 60?',
    options: [
      outcome('Both ZIPs', 'A lease identifies the selected run. Other runs of the same pipeline still follow normal cleanup.'),
      outcome('Neither ZIP', 'The 30-day rule still applies to the trial run. Run 843 has separate protection for the rollback window.'),
      outcome('Only the ZIP from run 843', 'The lease preserves the producing run and its pipeline artifact through day 60. Packages in a feed follow separate retention rules.')
    ],
    correct: 2
  },
  '3.9': {
    index: 2,
    question: 'Five regional modules each take four minutes. With @batchSize(2) and no other delays, when does the fifth module start and finish?',
    options: [
      outcome('Starts at 8 min, finishes at 12', 'Two pairs finish at minutes 4 and 8. The fifth region runs alone in the final batch.'),
      outcome('Starts at 4 min, finishes at 8', 'At minute 4 the second pair starts. Starting the fifth region then would put three modules in that batch.'),
      outcome('Starts at 16 min, finishes at 20', 'That timing assumes one region at a time. The decorator allows two independent modules in each batch.')
    ],
    correct: 0
  },
  '4.1': {
    index: 3,
    question: 'Mara keeps Basic access but loses the group membership that granted her only Read permission on billing-api. Can she fetch a new commit?',
    options: [
      outcome('Yes, Basic still includes Repos', 'Basic makes the feature available. A new fetch also requires permission to read this particular repository.'),
      outcome('No, the repository grant is gone', 'The group was her only route to Read. The server now denies a fresh fetch even though her access level is unchanged.')
    ],
    correct: 1
  },
  '4.2': {
    index: 3,
    question: 'The signer reads CERT_FILE and SIGNING_PIN from its environment. YAML maps only CERT_FILE. SigningPin is a linked secret. Which inputs reach the script?',
    options: [
      outcome('Both the file path and the PIN', 'The linked group supplies a pipeline secret. Azure Pipelines requires an explicit environment mapping before this script can read it.'),
      outcome('Only the certificate file path', 'The path is mapped. Add SIGNING_PIN: $(SigningPin) under this step’s env block so the script can read the PIN without printing it.'),
      outcome('Neither input', 'The secure file was downloaded and its path mapped. Only the secret still needs to be passed into the signing step.')
    ],
    correct: 1
  },
  '4.3': {
    index: 4,
    question: 'An Azure Repos PR builds successfully but adds a high-severity dependency alert. Main requires AdvancedSecurity/NewHighAndCritical. Can it merge normally?',
    options: [
      outcome('The security check blocks completion', 'The alert is both new and high severity. The required security status can block the PR independently of the successful build.'),
      outcome('The successful build allows completion', 'The build is one required result. The target branch also waits for the security status to pass.'),
      outcome('Only a critical alert would block it', 'The check covers two severity levels. A newly introduced high-severity finding is enough to fail it.')
    ],
    correct: 0
  },
  '5.1': {
    index: 2,
    question: 'The project has 7 open, 3 in-progress and 12 resolved incidents. Three retries fail for one open incident. How many incidents still need attention?',
    options: [
      outcome('Seven incidents', 'The team has begun work on three more incidents. Those remain unresolved until the fixes are complete.'),
      outcome('Thirteen incidents', 'The three failed retries belong to an existing issue. They increase the failed-run count without adding incidents.'),
      outcome('Ten incidents', 'Seven open plus three in progress gives ten unresolved issues. Count retries separately when reporting the build failure rate.')
    ],
    correct: 2
  },
  '5.2': {
    index: 3,
    question: 'A 960 ms request waits for a 780 ms receipt call including a 714 ms write. Only the write gets 700 ms faster. With no parallel work, how long is the request?',
    options: [
      outcome('80 ms', 'That is the new receipt call duration. The request also spends 180 ms outside the receipt call.'),
      outcome('960 ms', 'The request waits for the write to finish. With no parallel work hiding that delay, the saved time reaches the caller.'),
      outcome('260 ms', 'The receipt call falls to 80 ms. Add the other 180 ms. The nested write saved 700 ms once, even though both parent spans got shorter.')
    ],
    correct: 2
  }
}
