export default {
  '5.1': {
    question: 'The nightly build failed at 02:00. Why did nobody on call hear about it?',
    principle: 'A pipeline knows whether a run succeeded. A monitoring system observes the running service. Each event needs a rule that recognizes it and a route to someone who can act. A dashboard gives people a place to look, while a notification reaches them when they are away.',
    walkthrough: [
      {
        label: 'Choose the event',
        action: 'The production application is healthy, but the latest Azure Pipelines build of Inventory failed. In project notifications, create a team subscription for completed builds, narrow it to Inventory and failed results, then select the responsible team for delivery.',
        why: 'A live-site availability alert has no reason to fire while yesterday’s version still serves customers. The build system holds the failure event and the link to the run.'
      },
      {
        label: 'Check the audience on GitHub',
        action: 'A second repository uses GitHub Actions. Turn on failure-only workflow notifications for runs you trigger. For team-wide routing, subscribe the incident integration to the `workflow_run` webhook and check for `action = completed` and `workflow_run.conclusion = failure` on the intended workflow.',
        why: 'Personal preferences cover your own triggered runs. A scheduled or colleague-triggered failure needs an explicit route to the team. Test a failed and a successful run under another account.'
      },
      {
        label: 'Make unresolved failures visible',
        action: 'Add a linked issue for each incident to a GitHub Project. Open Insights, create a chart of item count by Status, filter to the team’s build incidents and save it. Three in progress and seven open means ten still need attention.',
        why: 'The chart counts tracked work. Several failed retries can belong to one incident, so use run history for the build failure rate.'
      },
      {
        label: 'Connect production signals',
        action: 'For a separate rise in live request errors, configure an Azure Monitor log search alert over application telemetry. Attach an action group that starts a Logic App to open an Azure Boards bug with the alert identifier and a link to the investigation.',
        why: 'The query detects the condition. The action group routes it. The Logic App translates the alert into work and can use the identifier to avoid creating a second bug when the alert resolves.'
      }
    ],
    comparisons: [
      { option: 'Application Insights', when: 'Instrument requests, exceptions and calls to other services to diagnose customer-facing failures.', limit: 'Application traces alone cannot show every operating system counter.' },
      { option: 'Virtual machine monitoring', when: 'Use Azure Monitor Agent and a data collection rule for guest counters and logs you need to collect.', limit: 'A processor metric alone cannot explain memory pressure inside the machine.' },
      { option: 'Container insights', when: 'Investigate workload health, restarts and container output in a Kubernetes cluster.', limit: 'A healthy node can host a failing application. Check the relevant workload and container.' },
      { option: 'Storage insights', when: 'Compare request volume, availability and latency across storage accounts.', limit: 'For individual reads, send blob service logs to Log Analytics through a diagnostic setting. A cross-subscription route requires permissions on both sides.' },
      { option: 'Network insights', when: 'Inspect network resource health and connectivity when several services lose a route.', limit: 'A reachable endpoint can still return application errors.' }
    ],
    sources: [
      { name: 'Azure DevOps team notifications', url: 'https://learn.microsoft.com/en-us/azure/devops/organizations/notifications/manage-team-group-global-organization-notifications?view=azure-devops' },
      { name: 'GitHub Actions notification scope', url: 'https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs' },
      { name: 'Workflow run webhook events', url: 'https://docs.github.com/en/webhooks/webhook-events-and-payloads#workflow_run' },
      { name: 'Create a GitHub Project chart', url: 'https://docs.github.com/en/issues/planning-and-tracking-with-projects/viewing-insights-from-your-project/creating-charts' },
      { name: 'Azure Monitor insights by resource', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/visualize/insights-overview' },
      { name: 'Diagnostic setting destinations', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/data-collection/diagnostic-settings#destinations' },
      { name: 'Route Azure alerts through Logic Apps', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/alerts/alerts-logic-apps' }
    ],
    transfer: ['cp-alert-route', 'cp-log-alert', 'cp-diagnostic', 'cp-pods', 'cp-diagnostic-routing']
  },

  '5.2': {
    question: 'Requests doubled and checkout slowed down. Is the server out of processing power?',
    principle: 'Traffic volume measures demand. Response time measures what customers experienced. Resource measurements help explain the delay, and a trace shows where one request spent its time. Compare all four over the same period before choosing a fix.',
    walkthrough: [
      {
        label: 'Build comparable windows',
        action: 'For this unsampled example, use Kusto Query Language in a Log Analytics workspace. Run `AppRequests | where TimeGenerated > ago(1h) and Name == "POST /pay" | summarize Calls=count(), P95ms=percentile(DurationMs, 95) by bin(TimeGenerated, 5m) | order by TimeGenerated asc`.',
        why: 'The filter keeps one operation. Each row represents a five-minute interval with data. The 95th percentile estimates the response time at or below which 95% of the recorded requests completed.'
      },
      {
        label: 'Separate usage from latency',
        action: 'Compare two complete intervals. Payment calls rise from 500 to 1,000. The 95th percentile climbs from 220 to 970 milliseconds. Application Insights reports about 450 active users in each interval. Inspect repeat submissions and retries.',
        why: 'Twice as many calls with a similar user count suggests more work per user. It does not establish whether retries caused the delay or followed it.'
      },
      {
        label: 'Compare the right machines',
        action: 'On the payment worker, processor use holds at 35% and available memory stays near 4 GB. Disk write latency rises from 3 to 80 milliseconds and the write queue grows. Network round-trip time to the gateway stays steady.',
        why: 'The disk is a better lead than more processor cores. Compare the affected machine with a healthy peer and verify that the application actually waits for those writes.'
      },
      {
        label: 'Test the cause',
        action: 'Open a slow request in Application Insights. Its 960-millisecond trace contains a 780-millisecond call to the receipt service. Follow that operation to the worker and confirm its write span overlaps the disk delay. Repeat the same load with the storage bottleneck removed.',
        why: 'A shared operation identifier joins the trace, and parent identifiers show which call waited for the write. A repeatable drop in both disk latency and request latency is stronger evidence than correlation alone.'
      }
    ],
    comparisons: [
      { option: 'Processor saturation', when: 'Sustained high processor use coincides with work waiting for processor time on the same instance.', limit: 'A fleet average can hide a single overloaded instance.' },
      { option: 'Memory pressure', when: 'Available memory falls while paging, collection pauses or restarts increase.', limit: 'A large but stable cache can consume memory without slowing requests.' },
      { option: 'Disk contention', when: 'Read or write latency rises with queue depth and the slow trace waits for storage.', limit: 'High throughput alone can reflect a healthy busy disk.' },
      { option: 'Network delay', when: 'Round-trip time or retransmissions rise on the route used by the slow dependency.', limit: 'A long dependency call also includes work at the destination.' },
      { option: 'Sampled request counts', when: 'Use `sum(ItemCount)` when each stored row represents several requests.', limit: 'A simple row count then measures stored records. The example percentile also describes the stored observations.' }
    ],
    sources: [
      { name: 'Application request fields in Log Analytics', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/apprequests' },
      { name: 'Analyze virtual machine performance', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/vm/vminsights-performance' },
      { name: 'Analyze application usage', url: 'https://learn.microsoft.com/en-us/azure/azure-monitor/app/usage' }
    ],
    transfer: ['cp-kql-group', 'cp-bucket', 'cp-p95', 'cp-dependency-join', 'cp-weight']
  }
}
