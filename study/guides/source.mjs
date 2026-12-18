export default {
  '2.1': {
    question: 'The pull request is green. Why does it stall in the merge queue?',
    principle: 'A review approves a change, and a test checks a particular version of the code. While a change waits, other work can reach the destination branch. A merge queue tests the combined version that would actually enter that branch.',
    walkthrough: [
      {
        label: 'Identify the branch at risk',
        action: 'Two teams propose changes to the same payment service on GitHub. Both pull requests target main. Each passed its own tests earlier, but the second change needs a fresh test with the first change included.',
        why: 'Each developer tested a different combination. Both can pass separately and still disagree on the format of a payment record.'
      },
      {
        label: 'Assign the right reviewer',
        action: 'On main, put `/payments/ @north/payments` below `* @north/platform` in `.github/CODEOWNERS`. Both teams are visible and have repository write access. Require code owner review on the protected branch.',
        why: 'The last matching line chooses the owner for a file. The branch rule makes that review mandatory. To allow either of two owners for the same path, put them on one line.'
      },
      {
        label: 'Run the missing check',
        action: 'The required GitHub Actions workflow listens only for `pull_request`. Change its trigger to `on: [pull_request, merge_group]` and check that the required job runs for the temporary group revision.',
        why: 'The queue creates a new revision and sends a distinct event. The previous green result belongs to a different revision. Relaxing the required check would leave the combined code untested.'
      },
      {
        label: 'Verify the outcome',
        action: 'The combined test fails because one change renamed a payment field. Restore compatibility, review the new commit and let the queue rebuild the group. Check the merged revision on main before backporting any fix to a supported branch.',
        why: 'A release branch has a different history. Give its backport a separate pull request and repeat validation against that line.'
      }
    ],
    comparisons: [
      { option: 'Trunk-based development', when: 'Integrate small changes into the main branch frequently, sometimes through very short branches.', limit: 'Unfinished behavior needs a safe way to stay hidden from users.' },
      { option: 'Feature branch', when: 'Develop a change separately and review it before merging.', limit: 'Long-lived branches accumulate conflicts and can drift from main.' },
      { option: 'Release branch', when: 'Maintain fixes for customers still on an older version.', limit: 'Every supported line adds validation and backport work.' },
      { option: 'Azure Repos build validation', when: 'Attach a required build to the target branch. Expire the result immediately when the target changes if fresh validation is essential.', limit: 'A push build after merge arrives too late to protect the merge.' }
    ],
    sources: [
      { name: 'GitHub merge queues', url: 'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue' },
      { name: 'How CODEOWNERS selects reviewers', url: 'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners' },
      { name: 'GitHub protected branches', url: 'https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches' },
      { name: 'Azure Repos branch policies', url: 'https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies?view=azure-devops' }
    ],
    transfer: ['cp-owners', 'cp-multi-owner', 'cp-protection', 'cp-merge-group', 'cp-backport-review']
  },

  '2.2': {
    question: 'Why does a one-line change require downloading a huge design repository?',
    principle: 'Separate three costs. Git stores history, checks files out onto disk and keeps local data ready for future commands. Reducing the files you see, reducing downloaded content and maintaining a large local repository solve different problems.',
    walkthrough: [
      {
        label: 'Measure what the developer needs',
        action: 'A designer needs `icons` and `shared` from a repository with 300 application folders. The server supports partial clones. Start with `git clone --filter=blob:none --sparse <repository> design`.',
        why: 'The filter defers downloading file contents until needed. Sparse mode begins with a narrow working tree. Combining them avoids fetching every file just to hide it again.'
      },
      {
        label: 'Select the useful folders',
        action: 'In the new design directory, run `git sparse-checkout set icons shared`. Confirm both folders appear. If a build needs fonts later, run `git sparse-checkout add fonts`.',
        why: 'Sparse checkout determines which paths appear locally. Root-level files can remain visible. A developer who can read the repository can request more directories.'
      },
      {
        label: 'Handle new binary assets',
        action: 'For new design files, install Git Large File Storage, run `git lfs install` followed by `git lfs track "*.psd"`, and commit `.gitattributes` along with a new design. Verify it appears in `git lfs ls-files`.',
        why: 'Git keeps a small pointer while the large content goes to separate storage. Teammates need the tracking rules and access to that store. This change leaves historical files untouched.'
      },
      {
        label: 'Draw the access boundary',
        action: 'A contractor may read only the shared icons. Publish the approved set as a versioned package, or put it in a separate repository with read access. Verify the contractor can retrieve version 3 and cannot open the private source repository.',
        why: 'Directory selection controls local convenience. Repository permissions control access. A versioned dependency also lets consumers adopt new icons on their own schedule.'
      }
    ],
    comparisons: [
      { option: 'Scalar', when: 'Register a large working copy for recommended Git settings and background maintenance.', limit: 'It cannot move historical binaries to external storage.' },
      { option: 'git-fat', when: 'Maintain an existing setup that uses Git filters and an external file store synchronized with rsync.', limit: 'The team must operate the store and install the matching client tooling.' },
      { option: 'Annotated tag', when: 'Run `git tag -a v3.0 -m "Approved icons"` and `git push origin v3.0` to publish one named release.', limit: 'A tag identifies a revision. It grants no permissions and packages no assets by itself.' },
      { option: 'Stop tracking a file', when: 'Use `git rm --cached local.ini` and add an ignore rule to retain the local file while removing it from the next revision.', limit: 'Earlier commits still contain it. Rotate an exposed credential immediately, then coordinate history cleanup and refreshed clones if necessary.' }
    ],
    sources: [
      { name: 'Large files in Azure Repos', url: 'https://learn.microsoft.com/en-us/azure/devops/repos/git/manage-large-files?view=azure-devops' },
      { name: 'Configure Git Large File Storage', url: 'https://docs.github.com/en/repositories/working-with-files/managing-large-files/configuring-git-large-file-storage' },
      { name: 'Git sparse checkout', url: 'https://git-scm.com/docs/git-sparse-checkout' },
      { name: 'Scalar and scheduled maintenance', url: 'https://git-scm.com/docs/scalar' },
      { name: 'Remove sensitive information from history', url: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository' }
    ],
    transfer: ['cp-sparse', 'cp-monorepo', 'cp-large-audio', 'cp-pointers', 'cp-publish-one']
  }
}
