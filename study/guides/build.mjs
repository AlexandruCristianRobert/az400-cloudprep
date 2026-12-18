export default {
  '3.1': {
    question: 'The build can restore yesterday’s library. Why does today’s version return “forbidden”?',
    principle: 'A feed is a package store. When it also pulls packages from an upstream registry, the first download of a version can require a write to the feed. A build allowed to read saved copies can still be unable to save a new one.',
    walkthrough: [
      {
        label: 'Compare the two requests',
        action: 'The billing pipeline uses one Azure Artifacts feed. Library `format-money@3.1.0` is already saved there. Version `3.1.1` exists only on the configured public registry. The same build identity can read 3.1.0.',
        why: 'The old restore proves that the project and feed are reachable. The difference is what the feed must do on the first request for 3.1.1.'
      },
      {
        label: 'Grant the smallest useful role',
        action: 'In feed permissions, find the actual Build Service identity and change Reader to Feed and Upstream Reader (Collaborator). Retry the restore on a fresh machine.',
        why: 'Collaborator can save packages retrieved from upstream. Publishing the team’s own packages requires a more powerful role, which this job does not need.'
      },
      {
        label: 'Prove the source',
        action: 'Verify that 3.1.1 now appears in the feed and that a Reader can restore that saved copy. Use the internal feed as the only configured package source for this test.',
        why: 'A second public source or a developer’s local copy could produce a successful restore while hiding a broken feed configuration.'
      },
      {
        label: 'Identify the deliverable',
        action: 'Record library 3.1.1 in the lock file. For pipeline run 842, publish the tested application as artifact `web` and record the commit and `$(Build.BuildId)`. Configure deployment to retrieve `web` from run 842.',
        why: 'Many application builds can consume the same library. The library version identifies the input. The run and artifact name identify the exact output that passed tests.'
      }
    ],
    comparisons: [
      { option: 'Azure Artifacts', when: 'Use an internal feed with upstream sources and views for curated package consumption.', limit: 'A feed view can include several approved versions. Pin a specific version when reproducibility matters.' },
      { option: 'GitHub Packages', when: 'For a supported registry with granular permissions, grant the consuming repository access and its workflow `packages: read`.', limit: 'The workflow token remains subject to package access rules, even across repositories in one organization.' },
      { option: 'Semantic versioning', when: 'For a stable public interface, use `3.2.0` for a compatible feature after `3.1.1`.', limit: 'Build metadata after `+` cannot make one version outrank another.' },
      { option: 'Calendar versioning', when: 'A monthly release train could use `2026.12.2` for its second December release under a year.month.sequence convention.', limit: 'The date says nothing about compatibility unless the team separately defines that promise.' }
    ],
    sources: [
      { name: 'Upstream sources and saved packages', url: 'https://learn.microsoft.com/en-us/azure/devops/artifacts/concepts/upstream-sources?view=azure-devops' },
      { name: 'Azure Artifacts feed permissions', url: 'https://learn.microsoft.com/en-us/azure/devops/artifacts/feeds/feed-permissions?view=azure-devops' },
      { name: 'Permissions for GitHub Packages', url: 'https://docs.github.com/en/packages/learn-github-packages/about-permissions-for-github-packages' },
      { name: 'Publish and download pipeline artifacts', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/artifacts/pipeline-artifacts?view=azure-devops' }
    ],
    transfer: ['cp-feed-sources', 'cp-feed-pipeline', 'cp-packages-scope', 'cp-metadata', 'cp-calver']
  },

  '3.2': {
    question: 'All 240 tests passed. Why should this pull request still wait?',
    principle: 'A passing test tells you that the behavior it checked matched expectations. Coverage tells you which code ran during testing. The most useful coverage question for a proposed change is often how much of the changed code the tests actually exercised.',
    walkthrough: [
      {
        label: 'Choose the denominator',
        action: 'An Azure Repos pull request changes 40 executable lines in a .NET service. The test run exercises 26 of them. The whole service reports 91% coverage. The team requires 80% of changed lines.',
        why: 'Changed-line coverage is `26 / 40 = 65%`. The 91% figure includes old code and can hide an untested branch in the new logic.'
      },
      {
        label: 'Collect usable evidence',
        action: 'In Verify, provision .NET with `UseDotNet@2` and run tests with coverage enabled. Publish via `PublishCodeCoverageResults@2` with `summaryFileLocation: "**/coverage.cobertura.xml"` and `failIfCoverageEmpty: true`. Supply `pathToSources` when the report lacks absolute source paths.',
        why: 'The test runner must produce a report before the publisher can read it. The empty-report setting catches missing evidence. The 80% rule still needs a separate check.'
      },
      {
        label: 'Make the target enforceable',
        action: 'In `azurepipelines-coverage.yml` at the repository root, set `coverage: { status: { diff: { target: 80% } } }`. Require the `Verify/codecoverage` status on main alongside the required validation build.',
        why: 'The pipeline produces the coverage status. The target branch policy decides whether a failed status blocks completion. The validation build separately protects against test failures.'
      },
      {
        label: 'Decide what to test next',
        action: 'At least 32 changed lines must run. Add tests for an invalid currency and a refund at the rounding boundary that exercise six previously untouched lines. Assert the returned amounts and error messages, then rerun the build.',
        why: 'With the same 40-line denominator, `32 / 40 = 80%` meets the target. Assertions make the tests useful when a calculation changes.'
      }
    ],
    comparisons: [
      { option: 'Local unit test', when: 'Check the rounding function quickly with fixed inputs before pushing.', limit: 'A fake database cannot demonstrate that the real schema accepts the refund.' },
      { option: 'Integration test', when: 'Use a test agent with network access to a disposable database to exercise a real transaction.', limit: 'Parallel agents need isolated test data or their writes can interfere.' },
      { option: 'Load test', when: 'Check response time and failure rate at the expected request volume before release.', limit: 'Coverage percentages cannot predict behavior when hundreds of requests compete for resources.' },
      { option: 'Release check', when: 'Let the environment owner require security clearance or operational approval before deployment.', limit: 'A person approving a release cannot recover a missing test report.' }
    ],
    sources: [
      { name: 'Configure and enforce pull request coverage', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/test/review-code-coverage-results?view=azure-devops' },
      { name: 'Publish code coverage results', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/publish-code-coverage-results-v2?view=azure-pipelines' },
      { name: 'Distribute tests across agents', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/test/parallel-testing-vstest?view=azure-devops' },
      { name: 'Release approvals and checks', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops' }
    ],
    transfer: ['cp-coverage-file', 'cp-coverage-empty', 'cp-coverage-delta', 'cp-coverage-gate', 'cp-load-threshold']
  },

  '3.3': {
    question: 'Can a team keep its code on GitHub and still use a private Azure Pipelines build farm?',
    principle: 'A repository stores the code. A pipeline schedules work. An agent or runner is the machine that executes a job. Choose those three parts independently, then check who can start a run and what every machine can reach.',
    walkthrough: [
      {
        label: 'Connect the repository',
        action: 'The team keeps its review process on GitHub and a licensed compiler in Azure. Install the Azure Pipelines GitHub App for the selected repository. Create a pipeline from that repository and confirm the build check appears on a test pull request.',
        why: 'The installation connects the repository without depending on one developer’s personal token. GitHub can then require the returned check before a merge.'
      },
      {
        label: 'Choose the trigger',
        action: 'For a GitHub repository, include `pr: { branches: { include: [main] } }` in the Azure pipeline file for pull requests targeting main. Set `trigger: [main]` for pushes to main. Run untrusted validation on isolated hosted machines.',
        why: 'The pull request filter selects the destination branch. The push trigger catches the integrated revision. If the code moves to Azure Repos Git, configure pull request build validation through the target branch policy.'
      },
      {
        label: 'Separate private work',
        action: 'For the private GitHub build, set `pr: none` and `trigger: [main]` in Azure Pipelines. Authorize only this pipeline for `CompilerFarm`. Have the pool owner add a Branch control check allowing only protected `refs/heads/main`. Confirm that a run from a feature branch cannot use the pool.',
        why: 'Authorization identifies a pipeline. The owner’s check restricts the revision it can run. Omitting the PR trigger can allow PR validation by default. Give the pool a versioned compiler image and a network route to the license server.'
      },
      {
        label: 'Price the bottleneck',
        action: 'Four compiler jobs take 8 minutes each. Three machines are ready, two parallel jobs are licensed and two compiler seats are available. With no other work or startup time, the jobs finish in two waves, or 16 minutes.',
        why: 'Only two jobs can run at once. Buying a fourth machine leaves both limits in place. Even a third simultaneous job would still need a second wave for job four.'
      },
      {
        label: 'Rehearse maintenance',
        action: 'Build the next machine image with the updated compiler. Run a known project against it, compare outputs and replace old workers in batches. Retain the previous image until the new one passes.',
        why: 'A repeatable image makes the build toolchain reviewable. Keep credentials outside the image so replacing a worker does not distribute a permanent secret.'
      }
    ],
    comparisons: [
      { option: 'GitHub Actions', when: 'Keep workflow files in `.github/workflows` and use `runs-on` to select a runner.', limit: 'Every requested label must match. Labels alone do not control which repositories may use the runner.' },
      { option: 'Azure Pipelines', when: 'Reuse existing agent pools, environment checks and service connections, including with a GitHub repository.', limit: 'Connecting the repository does not grant a build permission to use a protected pool.' },
      { option: 'Hosted worker', when: 'Use a fresh machine for standard builds and untrusted code with limited credentials.', limit: 'A later job needs an explicit artifact handoff. Local files disappear with the machine.' },
      { option: 'Self-hosted scale set', when: 'Scale from a custom virtual machine image for specialist tools or private networking.', limit: 'Budget for image maintenance, startup time, standby machines and licensed concurrency.' }
    ],
    sources: [
      { name: 'Build GitHub repositories with Azure Pipelines', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/repos/github?view=azure-devops' },
      { name: 'Pull request trigger support', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/yaml-schema/pr?view=azure-pipelines' },
      { name: 'Resource checks and branch control', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops#branch-control' },
      { name: 'Virtual machine scale set agents', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/agents/scale-set-agents?view=azure-devops' },
      { name: 'Parallel job capacity and licensing', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/licensing/concurrent-jobs?view=azure-devops' }
    ],
    transfer: ['cp-github-app', 'cp-new-machine', 'cp-labels', 'cp-job-slots', 'cp-parallel-price']
  }
}
