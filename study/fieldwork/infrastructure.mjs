import { chart, code, flow, table, step, solve, retry } from './author.mjs'

export default {
  '3.7': {
    title: 'Retire one site in a shared resource group',
    brief: 'A temporary site shares an Azure resource group with a permanent API and an operations dashboard. Remove the preview site and add an owner tag to the API while preserving everything else.',
    source: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/templates/deployment-modes',
    steps: [
      step(
        'Read the live preview',
        'The Bicep file no longer declares the preview site. The what-if operation completed without expansion limits. What should the change record say about the proposed deployment?',
        'A resource can disappear from the template while continuing to exist in Azure. Check the deployment mode.',
        table('Incremental what-if · shared group', ['Resource', 'Change'],
          ['Permanent API', 'Modify'], ['Preview site', 'Ignore'], ['Ops dashboard', 'Ignore']),
        retry('Both omitted resources will be deleted.',
          'Incremental mode leaves omitted resources alone. Look for an explicit Delete in the preview before claiming removal.'),
        retry('The deployment will fail because the dashboard is unmanaged.',
          'A shared resource group can contain resources outside this template. Ignore here means that deployment leaves them untouched.'),
        solve('The API will change and the preview site will still exist.',
          'The review catches an incomplete retirement plan. The dashboard is safe, but the omitted preview site would keep running.')
      ),
      step(
        'Preserve the API tags',
        'The target API replaces its tags as a set. Revise this resource definition so the new owner appears without losing the two required tags.',
        'Omitting an entire resource and omitting part of a resource you redeploy have different consequences.',
        code('Tag diff for the permanent API', '~ tags\n  - costCenter: "119"\n  - tier: "critical"\n  + owner: "catalog"'),
        solve('Declare all three tags and rerun what-if.',
          'The new preview adds owner while preserving costCenter and tier. The resource definition now describes the complete desired tag set.'),
        retry('Accept the diff because the deployment is incremental.',
          'The API is explicitly being redeployed. Its tag set can be replaced even when unrelated resources remain untouched.'),
        retry('Apply the owner tag manually and deploy this file unchanged.',
          'The next deployment still declares only owner. Fix the source of the unwanted removals before applying the change.')
      ),
      step(
        'Limit the deletion',
        'The site is disposable and has no dependents. Operations requires a reviewed deletion plan. Which plan meets the exact scope of the ticket?',
        'Compare the full set of resources affected with the ticket. An operation scoped to the group can touch another team’s resources.',
        table('Final plans · same approved API edit', ['Plan', 'Removals'],
          ['A · Complete mode', 'Preview, dashboard'], ['B · Incremental only', 'None'], ['C · Targeted deletion', 'Preview']),
        retry('Run plan A and recreate the dashboard afterwards.',
          'The dashboard must remain live. A plan that deletes it exceeds the approved scope even if you intend to rebuild it.'),
        retry('Run plan B twice to clear resources missing from source.',
          'Repeating an incremental deployment still leaves the omitted site in place. Retirement requires an explicit removal plan.'),
        solve('Verify the site’s resource ID, then run plan C.',
          'The team applies the reviewed tag edit and removes only the named site. A final inventory shows the API and dashboard still present.')
      )
    ],
    takeaway: 'Incremental deployment preserves resources outside the template. For a resource you redeploy, describe the full desired configuration. Review deletions separately.'
  },

  '3.8': {
    title: 'Repair a cache hit that breaks the build',
    brief: 'A .NET search indexer runs on fresh hosted agents. Engineers want a faster Azure Pipeline without changing dependency versions or sacrificing reproducible builds.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/artifacts/caching-nuget?view=azure-devops',
    steps: [
      step(
        'Target the repeat cost',
        'Every run has the same dependency lock file. Which change can save the most time while keeping all validation steps?',
        'Look for the largest recurring cost that can reuse downloaded inputs from another run.',
        chart('Last five builds · median time', 'min', { 'Wait for agent': 1, 'NuGet downloads': 9, 'Compile': 3, 'Tests': 2 }),
        retry('Add a second parallel job slot to reduce the wait.',
          'Even eliminating the whole wait saves one minute. Most of the time is already spent on an agent.'),
        solve('Cache NUGET_PACKAGES by OS and packages.lock.json.',
          'The first successful run saves the package directory. The next agent gets a cache hit for the same OS and dependency set.'),
        retry('Run the two one-minute test groups in parallel.',
          'That saves at most one minute before overhead. The nine-minute download repeats even when dependencies are unchanged.')
      ),
      step(
        'Recreate the missing file',
        'The next build fails despite that exact hit. Repair it while retaining the download savings and enforcing the committed lock file.',
        'The cache contains packages. A restore also creates a project-specific dependency graph in the checkout.',
        code('Fresh checkout · cache hit', 'Cache@2              restored packages\ndotnet restore       skipped on hit\ndotnet build --no-restore\nNETSDK1004: obj/project.assets.json not found'),
        solve('Run dotnet restore --locked-mode even on hits.',
          'Restore rebuilds project.assets.json using the cached packages. The lock stays fixed, and the build can safely use --no-restore.'),
        retry('Keep skipping restore and change the cache key to the branch.',
          'Changing a key cannot create the missing project file. A later hit on this branch would have the same problem.'),
        retry('Copy the NuGet package directory into obj before compilation.',
          'Package folders contain library files. The SDK needs a generated dependency graph for this project and target framework.')
      ),
      step(
        'Prove the cache is optional',
        'The team updates one dependency and commits a new lock file. Choose the most useful verification before accepting the optimization.',
        'Measure performance and prove correctness under both a populated and an empty cache.',
        flow('Lock change', 'Previous key · H1', 'New key · H2', 'Fresh agent · no H2 entry'),
        retry('Restore only H1 and skip locked restore for this run.',
          'The old cache might lack the new dependency. You would also skip the check against the updated lock file.'),
        solve('Run H2 cold and warm. Compare versions and test results.',
          'The cold run downloads what is missing and succeeds. The warm run passes the same tests with the same dependencies and shorter download time.'),
        retry('Measure only the next cache hit and compare its elapsed time.',
          'A fast hit says little about a new agent with no entry. Exercise the miss path before treating the optimization as safe.')
      )
    ],
    takeaway: 'Cache replaceable downloads. Still run the step that resolves the locked dependency graph, and verify that both a hit and a miss produce a valid build.'
  },

  '3.9': {
    title: 'Find the vault across subscriptions',
    brief: 'An app needs a shared Key Vault URI. Platform owns the vault in another subscription in the same tenant. The deployment identity can read its properties. Wire the URI through Bicep without managing the vault.',
    source: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/existing-resource',
    steps: [
      step(
        'Resolve the correct scope',
        'The app deployment runs in subscription A. Both subscriptions have a group called shared. Choose the scope expression for the existing vault in subscription B.',
        'A resource group name identifies a group only within a subscription. Check the order of the scope arguments.',
        code('lookup.bicep · platformSub is B’s ID', "param platformSub string\nparam vaultName string\nresource vault 'Microsoft.KeyVault/vaults@2023-07-01' existing = {\n  name: vaultName\n  scope: ?\n}"),
        retry("resourceGroup('shared')",
          'That looks in the current subscription A. An existing declaration does not search other subscriptions for a matching resource.'),
        retry("resourceGroup('shared', platformSub)",
          'The two-argument overload takes the subscription ID first. This reverses the resource group name and subscription ID.'),
        solve("resourceGroup(platformSub, 'shared')",
          'Bicep now addresses the vault in B’s shared group. The existing declaration leaves its configuration under platform ownership.')
      ),
      step(
        'Return a usable endpoint',
        'The .NET client accepts a vault URL. Complete the output of lookup.bicep using the service-provided URI rather than guessing its suffix.',
        'Compare what the client expects with an Azure resource ID, a deployed name, and a service property.',
        table('Read-only vault properties', ['Value', 'Example'],
          ['name', 'lab-keys'], ['id', '/subscriptions/…/vaults/lab-keys'], ['properties.vaultUri', 'https://lab-keys.vault.azure.net/']),
        retry('output endpoint string = vault.name',
          'A name alone lacks the scheme and service domain. Read the endpoint property already available on the vault.'),
        retry('output endpoint string = vault.id',
          'The management-plane resource ID identifies the vault to Azure Resource Manager. It is not the HTTPS address accepted by the client.'),
        solve('output endpoint string = vault.properties.vaultUri',
          'The module returns the service’s URL without exposing keys or secrets. The app can use it with its own authorized runtime identity.')
      ),
      step(
        'Connect the modules',
        'Fill the app module parameter in main.bicep. It must consume the output of the lookup module and wait for that value.',
        'The parent can reference the module’s symbolic name. A resource declared inside the module belongs to that file’s scope.',
        code('main.bicep · parameters supplied by caller', "module keys './lookup.bicep' = {\n  name: 'read-vault'\n  params: {\n    platformSub: platformSub\n    vaultName: vaultName\n  }\n}\nmodule app './app.bicep' = {\n  name: 'deploy-app'\n  params: { vaultUrl: ? }\n}"),
        retry('vault.properties.vaultUri',
          'The vault symbol is private to lookup.bicep. Its parent receives the value through the declared output.'),
        solve('keys.outputs.endpoint',
          'Bicep sees the reference and schedules app after keys. The parent passes the resolved URL without a separate dependsOn entry.'),
        retry('keys.name',
          'This names the module deployment, read-vault. The app needs the endpoint value produced by that deployment.')
      )
    ],
    takeaway: 'Use an explicit scope to locate existing resources. Expose a safe property as an output and let the consuming reference establish deployment order.'
  }
}
