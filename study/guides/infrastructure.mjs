export default {
  '3.7': {
    question: 'All 60 servers deployed successfully. Why do eight still fail the audit?',
    principle: 'Provisioning creates a machine. Configuration management checks and maintains what happens inside it. A machine can keep its original size, network and disks while an administrator changes a service setting inside the operating system. That gap between intended and actual settings is drift.',
    walkthrough: [
      {
        label: 'Locate the difference',
        action: 'The security baseline requires a logging service to start automatically. The Azure resource preview shows no proposed infrastructure changes, yet eight operating systems report manual startup. Check the service setting on one affected host.',
        why: 'Azure Resource Manager compares the Azure resources described by the template. An unchanged virtual machine definition cannot prove that every setting inside it still matches policy.'
      },
      {
        label: 'Measure before enforcing',
        action: 'Keep the machine baseline under source control. Test it against one compliant and one deliberately misconfigured test machine. Use Azure Machine Configuration in `Audit` mode and review which setting fails on each machine.',
        why: 'Audit records compliance without applying changes. A known good and a known bad example show whether the rule can distinguish the intended states.'
      },
      {
        label: 'Apply the approved setting',
        action: 'Check the Machine Configuration extension and system-assigned identity on Azure VMs, or the Connected Machine agent on Arc servers. Confirm assignment permissions. Pilot a correctable configuration through Azure Policy with `ApplyAndAutoCorrect`. Create a remediation task for existing noncompliant machines.',
        why: 'The remediation task brings existing machines under the configuration. Once applied, the local agent can correct later drift at a subsequent evaluation.'
      },
      {
        label: 'Verify repeatability',
        action: 'On a disposable pilot machine, change the setting back to manual. Observe the next evaluation restore automatic startup. Reapply the same configuration, confirm nothing else changes and then expand the assignment.',
        why: 'The first test proves correction. The second demonstrates idempotence, meaning repeated application leaves an already correct system stable.'
      }
    ],
    comparisons: [
      { option: 'Bicep and Azure Resource Manager', when: 'Describe networks, machines and other Azure resources in reviewed files and automate validation, preview and deployment.', limit: 'A resource preview alone has no view of an arbitrary guest service.' },
      { option: 'ApplyAndMonitor', when: 'Apply the desired setting once and report later deviations for human review.', limit: 'Correcting later drift requires another remediation action.' },
      { option: 'Azure Automation State Configuration', when: 'Recognize existing systems that compile PowerShell Desired State Configuration and let registered nodes pull it.', limit: 'Microsoft plans retirement on September 30, 2027. Plan migration to Azure Machine Configuration.' },
      { option: 'Azure Deployment Environments', when: 'Identify self-service projects that let developers select approved environment definitions from a catalog and a permitted environment type.', limit: 'This provisions an environment. It does not continuously repair guest settings. The service retires February 22, 2027.' }
    ],
    sources: [
      { name: 'Machine Configuration remediation modes', url: 'https://learn.microsoft.com/en-us/azure/governance/machine-configuration/concepts/remediation-options' },
      { name: 'Automation State Configuration lifecycle', url: 'https://learn.microsoft.com/en-us/azure/automation/automation-dsc-overview' },
      { name: 'Azure Deployment Environments lifecycle', url: 'https://learn.microsoft.com/en-us/azure/deployment-environments/overview-what-is-azure-deployment-environments' },
      { name: 'Catalogs, projects and environment types', url: 'https://learn.microsoft.com/en-us/azure/deployment-environments/concept-environments-key-concepts' }
    ],
    transfer: ['cp-guest-policy', 'cp-iac-choice', 'cp-catalog-source', 'cp-same-source', 'cp-review-inputs']
  },

  '3.8': {
    question: 'How do you replace a classic pipeline without publishing twice or losing rollback files?',
    principle: 'Migrating a pipeline means preserving its behavior as well as its steps. A schedule, a secret, an approval and a retention rule can all live outside the build definition. Compare both pipelines on the same input while only one can change production.',
    walkthrough: [
      {
        label: 'Inventory the current path',
        action: 'A classic build runs at 08:00 local time, publishes a ZIP file and triggers a classic release. The release needs owner approval and keeps rollback evidence for 180 days. Record each trigger, variable, protected connection, output and consumer.',
        why: 'Exporting build steps alone would leave the release trigger and approval unaccounted for. Record which settings live in the project or on the resource before switching anything off.'
      },
      {
        label: 'Reconstruct the schedule',
        action: 'Export a supported classic build to YAML. Recreate release tasks in deployment stages and configure environment checks separately. At a fixed UTC+2 offset, use `cron: "0 6 * * *"` with `always: true` for 08:00 every day, including days with no changes.',
        why: 'Classic releases lack a full YAML export. YAML schedules use universal time, so review daylight saving changes. At cutover, remove schedule overrides from pipeline settings and push the YAML change so Azure reevaluates the schedule.'
      },
      {
        label: 'Run a safe comparison',
        action: 'Initially use manual runs with automatic triggers disabled. Restrict the replacement to a test destination. Build the same commit, compare the package manifest, test totals and deployment plan, then measure queue time separately from execution.',
        why: 'A new pipeline can finish faster simply because a test or approval disappeared. A test destination prevents the comparison from producing a second live release.'
      },
      {
        label: 'Switch one publisher at a time',
        action: 'Disable the old publishing trigger and drain its active releases. Enable the reviewed YAML path. Confirm that the next commit produces one release and retrieves exactly the artifact from that run.',
        why: 'The old definition can remain available for investigation without continuing to deploy. Check both push and scheduled paths so the next morning does not reveal a duplicate.'
      },
      {
        label: 'Preserve the rollback window',
        action: 'Normal cleanup runs after 30 days. On production promotion, create a 180-day retention lease for the producing run using its run and definition identifiers. Verify the lease, download the ZIP and check dependency feed retention separately.',
        why: 'Removing a run also removes its associated pipeline artifacts. A lease protects a selected run while routine cleanup continues. Package feeds have independent lifecycle rules.'
      }
    ],
    comparisons: [
      { option: 'Queue delay', when: 'Jobs wait 12 minutes before starting. Check eligible agents and available parallel job slots.', limit: 'Caching a download saves execution time only after a job starts.' },
      { option: 'Execution bottleneck', when: 'Two independent suites take 7 and 9 minutes. With two suitable agents and slots, parallel execution reduces 16 minutes to 9.', limit: 'A shared test database or scarce license can make parallel runs unsafe or ineffective.' },
      { option: 'Flaky test', when: 'The same test alternates between pass and fail on unchanged inputs. Capture timing, order and shared state.', limit: 'A passing retry can conceal the problem in success-rate reports.' },
      { option: 'Failure rate', when: 'Compare 3 failures in 60 runs with 4 in 100. The rate improved from 5% to 4%.', limit: 'Use comparable workloads and time windows. Raw failure counts alone suggest the opposite trend.' }
    ],
    sources: [
      { name: 'Migrate classic pipelines to YAML', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/migrate/from-classic-pipelines?view=azure-devops' },
      { name: 'Scheduled triggers and overrides', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/scheduled-triggers?view=azure-devops' },
      { name: 'Create a retention lease from a pipeline', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/build/run-retention?view=azure-devops' },
      { name: 'Run and test retention policies', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/policies/retention?view=azure-devops' },
      { name: 'Azure Artifacts package retention', url: 'https://learn.microsoft.com/en-us/azure/devops/artifacts/how-to/delete-and-recover-packages?view=azure-devops' }
    ],
    transfer: ['cp-classic', 'cp-retention-window', 'cp-retention-target', 'cp-bottleneck', 'cp-failure-trend']
  },

  '3.9': {
    question: 'Five regions need the same service. How can Bicep deploy only two at a time?',
    principle: 'A Bicep module is a reusable description of resources. A loop creates an instance for each input. A batch limit controls concurrency, while a reference to another resource or module tells Azure which result must exist first.',
    walkthrough: [
      {
        label: 'Define one regional unit',
        action: 'Create `site.bicep` with `param location string` and the resources for one region. Include the region in resource names that must differ. In the parent, accept `param locations array` and supply five distinct regions in deployment order.',
        why: 'One reviewed module keeps the regions consistent. Each iteration receives its own value. Names that collide can still cause two iterations to update the same resource.'
      },
      {
        label: 'Create the loop',
        action: 'Declare `module sites \'./site.bicep\' = [for place in locations: { params: { location: place } }]`. Leave out the deployment name so Bicep generates one. If the module exports an endpoint, `sites[0].outputs.endpoint` reads the first result.',
        why: 'Each location becomes one instance. If you also need the position, use `for (place, i) in locations`. Index zero selects the first input regardless of finish order. Generated deployment names avoid collisions between simultaneous module deployments.'
      },
      {
        label: 'Limit parallel work',
        action: 'Place `@batchSize(2)` on the line directly above the module declaration. With five independent regions and exactly four minutes per region, predict the completion times before running it.',
        why: 'Regions one and two finish at minute 4. Three and four finish at minute 8. The last finishes at minute 12. This estimate ignores startup and other limits. The decorator controls module deployments inside Azure.'
      },
      {
        label: 'Check the plan and the outcome',
        action: 'Run `az bicep build --file main.bicep`, then preview the deployment with the actual parameter file using `az deployment group what-if`. Confirm five expected regional resource sets. Inspect deployment operations after an approved test run to check the timing.',
        why: 'Compilation catches syntax problems. The preview shows planned resource changes. The deployment history reveals when each operation actually ran.'
      }
    ],
    comparisons: [
      { option: 'Input constraints', when: 'Use `@minLength(1)` on the array to reject an empty region list.', limit: 'A minimum count does not guarantee distinct or supported regions.' },
      { option: 'Conditional deployment', when: 'Use `if (enableSite)` to omit a resource for one environment.', limit: 'A separately declared child needs its own condition. Guard access to properties of a resource that might be absent.' },
      { option: 'Implicit dependency', when: 'Pass a network module’s subnet output into an application module to order those deployments.', limit: 'Two independent modules can still run concurrently. File order alone gives no execution guarantee.' },
      { option: 'Pipeline parallelism', when: 'Use a job matrix when each region needs a separate worker, toolchain or test run.', limit: 'A pipeline job limit and a Bicep batch limit act at different layers. One job can submit many resource operations.' }
    ],
    sources: [
      { name: 'Bicep module names and outputs', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/modules' },
      { name: 'Loops and batch sizes', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/loops' },
      { name: 'Conditional resources', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/conditional-resource-deployment' },
      { name: 'Parameter constraints', url: 'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/parameters' }
    ],
    transfer: ['cp-module-choice', 'cp-loop-index', 'cp-batch-math', 'cp-bicep-conditional', 'cp-skip-null']
  }
}
