import { code, table, step, solve, retry } from './author.mjs'

export default {
  '2.1': {
    title: 'Close the gap in main',
    brief: 'A device team found unreviewed firmware on main in Azure Repos. Keep the release bot’s ability to open PRs, then walk a corrected change through the policy.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies?view=azure-devops',
    steps: [
      step(
        'Stop direct writes',
        'The audit log shows a direct push by the bot. Remove the permission that let it skip the required review without blocking work on topic branches.',
        'Identify the operation that wrote the commit. Azure Repos checks two different bypass permissions.',
        table('Release bot · effective permissions', ['Permission', 'Scope', 'Result'],
          ['Contribute', 'Topic branches', 'Allow'], ['Bypass on push', 'main', 'Allow'], ['Bypass on PR completion', 'main', 'Deny']),
        solve('Remove the bot’s push bypass on main.',
          'A direct push to main now fails the branch policy. The bot can still push a topic branch and open a PR for review.'),
        retry('Deny the bot’s PR completion bypass on main.',
          'That bypass is already denied. The audit entry records a push that skipped the PR process entirely.'),
        retry('Remove the bot’s access to topic branches.',
          'That would block normal work while leaving the exception on main in place. Trace the write to its destination.')
      ),
      step(
        'Count eligible votes',
        'PR 52 now needs two approvals. The author and latest pusher cannot count. All votes shown came after the last push. What is the smallest action that meets policy?',
        'A reviewer can become the latest pusher by committing a suggested fix.',
        table('PR 52 · latest iteration', ['Person', 'Role', 'Vote'],
          ['Bot', 'Author', 'None'], ['Ada', 'Last push', 'Approve'], ['Bao', 'Reviewer', 'Approve'], ['Cal', 'Reviewer', 'None']),
        retry('Complete the PR using Ada and Bao’s votes.',
          'Ada pushed the last change. Her approval is visible but excluded from the count. Only Bao qualifies.'),
        retry('Ask the bot to approve alongside Bao.',
          'The bot created the PR, so its vote cannot supply the second independent review.'),
        solve('Ask Cal to review the latest change.',
          'Cal approves. Bao and Cal supply the two eligible votes. The review policy turns green, but the firmware check still has work to do.')
      ),
      step(
        'Queue a safe merge',
        'The team is signing off. Arrange for one new commit on main as soon as the last required check passes, with no further manual action.',
        'Separate the decision about when the merge happens from the decision about its history.',
        table('PR 52 · no conflicts', ['Check', 'Status'],
          ['Approvals', '2 of 2'], ['Firmware tests', 'Running'], ['Source commits', '6'], ['Allowed methods', 'Squash, rebase and fast-forward']),
        solve('Set auto-complete with a squash merge.',
          'The PR waits for the required test. When it passes, Azure Repos combines the six source commits into one new commit on main.'),
        retry('Set auto-complete with rebase and fast-forward.',
          'The check would still be respected, but rebasing can preserve the six individual commits. The team wants a single change on main.'),
        retry('Select squash and leave auto-complete disabled.',
          'The history would be right, but someone would still need to complete the PR after the test passes.')
      )
    ],
    takeaway: 'Protect each way into the branch. Count only eligible reviews, wait for required checks, and choose a merge method that produces the intended history.'
  },

  '2.2': {
    title: 'Rescue one map from a lost commit',
    brief: 'A cartographer committed an improved trail map while HEAD was detached, then switched back to the repair branch. Recover the map without taking the experimental theme or disturbing a local note.',
    source: 'https://git-scm.com/docs/git-restore',
    steps: [
      step(
        'Anchor the lost work',
        'Detached HEAD pointed directly at a commit. Your new commit has no branch name yet. Use this reflog to give it a durable name without switching away from repair.',
        'Read the commit ID at the left of the entry that recorded the work. HEAD now points somewhere else.',
        code('git reflog · newest first', 'ec51c11 HEAD@{0}: checkout: moving from 4cc51f9 to repair\n4cc51f9 HEAD@{1}: commit: trail map and test theme\n13c203a HEAD@{2}: checkout: moving from repair to v8'),
        retry('git branch rescue ec51c11',
          'That names the current repair tip a second time. Find the entry created when the map was committed.'),
        solve('git branch rescue 4cc51f9',
          'The rescue branch now points to the detached commit. The map stays reachable, and your working tree remains on repair.'),
        retry('git branch rescue 13c203a',
          'That is the starting tag’s commit. The new map was added one entry later.')
      ),
      step(
        'Recover only the map',
        'Stage the recovered map and make its working copy match in a single command. Leave the other two paths alone.',
        'The index is the staging area for the next commit. The working tree holds the files on disk. Check both destinations and the path.',
        table('On repair · index matches HEAD', ['Path', 'Working copy', 'rescue'],
          ['map.json', 'Old', 'Corrected'], ['theme.css', 'Standard', 'Experimental'], ['note.md', 'Edited locally', 'Original']),
        retry('git restore --source=rescue -- map.json',
          'The file on disk would be correct, but the index would still hold the old map. The next commit would omit the fix.'),
        retry('git restore --source=rescue --staged --worktree -- .',
          'The dot selects the whole current directory. At the repository root it also brings in the theme and overwrites the local note.'),
        solve('git restore --source=rescue --staged --worktree -- map.json',
          'Both the index and working copy now contain the corrected map. The path restriction keeps the standard theme and the private note intact.')
      ),
      step(
        'Inspect the proposed commit',
        'Review the exact patch a plain git commit would record. The two status columns show staged and unstaged changes respectively.',
        'Compare HEAD with the index. A comparison that includes every working file can also include the local note.',
        code('git status --short', 'M  map.json\n M note.md'),
        solve('git diff --cached',
          'The patch contains only map.json. The index holds the recovered map, so a plain commit leaves the unstaged note on disk.'),
        retry('git diff',
          'This compares the working tree with the index. It shows the unstaged note and misses the staged map.'),
        retry('git diff HEAD',
          'This shows the combined changes since HEAD, mixing the map with the note. Narrow the comparison to staged changes.')
      )
    ],
    takeaway: 'Use the reflog to find a commit, a branch to keep it reachable, and a path-specific restore to recover only the intended content. Verify the index before committing.'
  }
}
