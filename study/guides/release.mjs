export default {
  '3.5': {
    question: 'Staging works with the test database. Will it still work after a slot swap?',
    principle: 'A deployment slot is a running copy of an App Service application with its own address. A swap warms the candidate with the target settings before routing customers to it. That creates a chance to catch configuration errors and a reason to take special care with production data.',
    walkthrough: [
      {
        label: 'Map settings to destinations',
        action: 'Production runs version 18 against OrdersLive. Staging runs version 19 against OrdersTest. Mark each database connection as a deployment slot setting so each destination keeps its intended connection after a swap.',
        why: 'The application version should move to customers. The test database should stay attached to staging. Record which settings should travel with the code and which must stay put.'
      },
      {
        label: 'Rehearse the switch',
        action: 'Here neither slot uses built-in site authentication. With staging as the source, start `az webapp deployment slot swap -g rg-shop -n shop-demo --slot staging --target-slot production --action preview`.',
        why: 'App Service applies the target’s slot-specific settings to the source during warm-up, then pauses before moving production traffic. The candidate may already be able to write to live systems. Disable side effects in the probe.'
      },
      {
        label: 'Read the failed probe',
        action: 'A read-only check on staging reports that version 19 expects a missing database column. Keep customers on 18. Repeat the command with `--action reset`, then arrange a compatible database migration and rerun the preview.',
        why: 'Reset cancels a pending preview and reapplies staging settings. It cannot undo data writes or repair an incompatible database. That is why the probe avoids writes.'
      },
      {
        label: 'Finish and verify',
        action: 'Once the probe succeeds, repeat the command with `--action swap`. Check the production address for version 19, request failures and response time. Keep version 18 in staging until the observation period ends.',
        why: 'If version 19 fails and the data remains compatible, swap the slots again to restore 18. Overwriting staging immediately would remove this fast recovery path.'
      }
    ],
    comparisons: [
      { option: 'Swap with preview', when: 'Pause an App Service swap to inspect behavior under the target configuration.', limit: 'Built-in site authentication in either slot prevents preview. Keep required authentication and choose a different validation plan.' },
      { option: 'Rolling deployment', when: 'Replace a few machines at a time behind a load balancer. With eight machines and two offline per batch, verify six can carry peak traffic.', limit: 'Both application versions must coexist. An unhealthy replacement should stay out of rotation.' },
      { option: 'Canary', when: 'Send a small traffic share to a candidate and compare its own error rate with the stable version.', limit: 'A tiny sample may say little. Aggregate health can hide a failing candidate.' },
      { option: 'Release ring', when: 'Advance from employees to pilot tenants and then to all customers after separate observation windows.', limit: 'The first group may use different workflows from paying customers.' },
      { option: 'Emergency hotfix', when: 'Use a reviewed fix based on the affected production version and an expedited path with tests, a rollback plan and a forward port.', limit: 'Deploying an unrelated development tip could introduce additional changes during the incident.' }
    ],
    sources: [
      { name: 'App Service slot swaps and preview commands', url: 'https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots' },
      { name: 'Safe deployment and recovery practices', url: 'https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments' },
      { name: 'Rolling deployments to virtual machines', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/yaml-schema/jobs-deployment-strategy-rolling?view=azure-pipelines' }
    ],
    transfer: ['cp-slot-settings', 'cp-regional-health', 'cp-canary-quantity', 'cp-preview-blocker', 'cp-traffic-mixture']
  },

  '3.6': {
    question: 'Two approved releases are waiting. Can the newer one safely go first?',
    principle: 'Within one pipeline run, dependencies put jobs in order. Across runs, an exclusive lock lets one deployment use a protected resource at a time. If each release contains a required change, the application must also check that the database is ready for that specific version.',
    walkthrough: [
      {
        label: 'Trace both releases',
        action: 'Database version 40 is live. Release 41 adds an optional column. Release 42 fills it for older rows. Each release contains only its own migration. Running 42 on version 40 would fail.',
        why: 'A newer build does not necessarily include every earlier change. Record the required starting schema version with each release and preserve both tested artifacts.'
      },
      {
        label: 'Protect the destination',
        action: 'In Azure Pipelines, have the production environment owner add an exclusive lock under Approvals and checks. Reference that environment from the deployment job in each run and set `lockBehavior: sequential` on the deployment stage.',
        why: 'Both runs must use the same protected resource. Sequential behavior lets waiting runs take turns. The default latest-run behavior can discard an older waiting deployment.'
      },
      {
        label: 'Enforce business order',
        action: 'Inside the protected stage, check the migration history before making changes. If 42 arrives first and finds version 40, stop without writing. Let 41 complete, then retry 42. Record each successful migration once.',
        why: 'A lock controls simultaneous access. It cannot infer the version relationship from arrival times. A history check also protects against repeating a completed migration after a lost connection.'
      },
      {
        label: 'Install the tested artifact',
        action: 'Check prerequisites in `preDeploy`. In `deploy`, run the migration from the tested artifact and stop on failure. Use `AzureWebApp@1` with `$(Pipeline.Workspace)/web/orders.zip`, `deployToSlotOrASE: true`, the target `resourceGroupName` and `slotName: staging`. Create that slot in advance.',
        why: 'The environment protects access. The task selects the slot and defaults to production. Only the deploy hook normally downloads pipeline artifacts automatically. For a script in the repository, add `checkout: self`.'
      },
      {
        label: 'Verify before expanding',
        action: 'Smoke-test staging before swapping it into production in `routeTraffic`. Check live requests in `postRouteTraffic`. Keep the new feature off until the data check passes. On failure, stop expansion and restore the last compatible application if safe.',
        why: 'The hook names organize work. Your tasks perform the routing and checks. A rollback must account for data the newer version may already have written.'
      }
    ],
    comparisons: [
      { option: 'Packaged binary', when: 'Deploy a tested archive to a compatible App Service runtime, selecting the exact artifact and path.', limit: 'A broad wildcard can match a second application archive in the same workspace.' },
      { option: 'Container image', when: 'Use `KubernetesManifest@1` to deploy a manifest pinned to a verified image digest.', limit: 'A movable tag such as latest can select different bytes on the next pull.' },
      { option: 'Deployment script', when: 'Use `AzureCLI@2` with a scoped service connection for a custom Azure operation.', limit: 'Handle failures and retries explicitly. A partially completed script can leave real changes behind.' },
      { option: 'Feature Manager', when: 'In Azure App Configuration use targeting for pilot users or a time window for scheduled exposure.', limit: 'The application must load, evaluate and refresh the flags. Turning one off cannot reverse a migration.' },
      { option: 'Approval', when: 'Let a resource owner decide whether a deployment may proceed.', limit: 'Two people can approve overlapping runs. Use a shared lock when only one run may write.' }
    ],
    sources: [
      { name: 'Exclusive locks and deployment checks', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops' },
      { name: 'Deployment jobs and lifecycle hooks', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/deployment-jobs?view=azure-devops' },
      { name: 'Azure Web App deployment task', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/tasks/reference/azure-web-app-v1?view=azure-pipelines' },
      { name: 'Feature filters in App Configuration', url: 'https://learn.microsoft.com/en-us/azure/azure-app-configuration/howto-feature-filters' }
    ],
    transfer: ['cp-ordered-releases', 'cp-lifecycle', 'cp-migration-retry', 'cp-deployment-job', 'cp-flag-filter']
  }
}
