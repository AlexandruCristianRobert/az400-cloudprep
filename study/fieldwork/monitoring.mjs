import { code, flow, table, step, solve, retry } from './author.mjs'

export default {
  '5.1': {
    title: 'Catch a false green status page',
    brief: 'A public transit site replaces the live departures board with a maintenance page during outages. Both responses return HTTP 200. Configure an Application Insights standard availability test that can tell them apart.',
    source: 'https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability',
    steps: [
      step(
        'Check the response body',
        'Keep the HTTP check and add one stable content match. The live departure time changes every minute.',
        'Look for a plain, case-sensitive string that is unique to the working response and survives the next update.',
        code('GET /departures · response bodies', 'Healthy     Transit | Live departures | 08:42\nMaintenance Transit | Check back soon'),
        retry('Match the text “Transit”.',
          'Both pages carry that word. The maintenance page would still pass the test.'),
        retry('Match the text “Live departures | 08:42”.',
          'That appears in the current response but disappears as soon as the time changes. Select the stable portion.'),
        solve('Match the text “Live departures”.',
          'The test now fails on the maintenance page despite its 200 status. Updating the departure time keeps a healthy page green.')
      ),
      step(
        'Choose a location threshold',
        'The test runs from five locations. Page the team whenever a majority report failure in one evaluation window. Tolerate a problem limited to any two locations.',
        'Count affected locations in each window. Repeated failures from one location still represent one location.',
        table('Failures by probe location · five tested', ['Window', 'Location IDs in failed probes'],
          ['08:45', 'A, A, B'], ['08:50', 'A, B, D'], ['08:55', 'A, B, C, D, E']),
        retry('Set the alert threshold to at least 2 of 5.',
          'That would page at 08:45. Two failures are still within the agreed tolerance.'),
        solve('Set the alert threshold to at least 3 of 5.',
          'Two isolated failures stay below the threshold. The 08:50 result crosses it, so Azure Monitor creates an alert.'),
        retry('Set the alert threshold to all 5 locations.',
          'That would delay detection until 08:55. A majority already reported the outage five minutes earlier.')
      ),
      step(
        'Complete the notification path',
        'The alert appears in Azure Monitor but the duty phone stays quiet. The Transit action group has passed a notification test. No suppression rules apply. What should change for the next incident?',
        'Trace the route from the specific alert rule to the tested receiver. Creating a receiver does not attach it to every rule.',
        flow('08:50 alert details', '3 locations failed', 'Status · Fired', 'Action groups · none'),
        retry('Increase the test frequency to every minute.',
          'The condition already fired. More frequent probes cannot supply the missing notification destination.'),
        retry('Create a second action group with the same phone.',
          'The first group already works. Creating a second unconnected group leaves this alert without a route.'),
        solve('Attach Transit and verify a fresh alert.',
          'A controlled recovery and repeat failure produces a new alert. The attached group now delivers the notification to the duty phone.')
      )
    ],
    takeaway: 'Monitor a response that proves the service works, define when enough locations agree, and test the complete route from a fired alert to a person.'
  },

  '5.2': {
    title: 'Stop counting retries as requests',
    brief: 'A captions API is slow on one replica. A workbook also reports more failed requests than the gateway received. Use unsampled Log Analytics data to isolate the delay and repair the count.',
    source: 'https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/apprequests',
    steps: [
      step(
        'Separate the replicas',
        'The query already selects one route in one service. Complete the summarize line to compare the slow end of the duration distribution on each replica.',
        'Identify the field that varies between replicas, then choose a statistic that exposes slower calls without relying on one maximum.',
        code('Workspace query · last 15 minutes', 'AppRequests\n| where TimeGenerated >= ago(15m)\n| where AppRoleName == "Captions"\n| where Name == "GET /captions"\n| summarize ?'),
        retry('percentile(DurationMs, 95) by AppRoleName',
          'AppRoleName is already fixed to Captions. This would pool both replicas into one result.'),
        solve('percentile(DurationMs, 95) by AppRoleInstance',
          'The per-instance p95 is 210 ms on cap-1 and 2,400 ms on cap-2. You open a slow request on cap-2 to see where the time went.'),
        retry('avg(DurationMs) by AppRoleInstance',
          'The grouping is right, but an average can hide a slow tail. Compare the upper end of each instance’s observed durations.')
      ),
      step(
        'Inspect one slow trace',
        'Request R8 took 2,400 ms. All rows shown belong to its operation. The three calls to the language service ran in sequence. Which path should you investigate first?',
        'Add waits only along a sequential path. Check which spans are direct children of R8 before attributing time to this request.',
        table('Operation O7 · duration in ms', ['Span', 'Parent', 'Duration'],
          ['Language try 1', 'R8', '800'], ['Language try 2', 'R8', '750'], ['Language try 3', 'R8', '700'], ['Other request', 'R2', '3,200']),
        solve('Inspect the language retry policy.',
          'The three direct calls account for 2,250 ms of the 2,400 ms request. One incoming request generated three dependency rows.'),
        retry('Inspect only the final 700 ms call.',
          'The response also waited for the two earlier attempts. Include all the sequential waits when estimating the delay.'),
        retry('Attribute the delay to the 3,200 ms span.',
          'That span has a different parent. A shared operation ID alone does not make it a direct call from R8.')
      ),
      step(
        'Repair the failure count',
        'The workbook joins failed AppRequests to direct dependencies with an inner join, then counts rows. Each request is recorded once before the join. Keep failures even when no dependency exists.',
        'Write down what one row represents before and after the join. An unmatched request disappears from an inner join.',
        table('Three failed requests · one row each', ['Request', 'Matching dependencies'],
          ['R8', '3'], ['R9', '1'], ['R10', '0']),
        retry('Count the inner-join rows and report four failures.',
          'That counts matching dependency rows. R8 contributes three rows and R10 contributes none.'),
        solve('Count the failed AppRequests before joining and report three.',
          'Each failed request contributes one row, including R10. The workbook shows three failures and keeps dependency details in a separate trace view.'),
        retry('Count distinct request IDs after the inner join and report two.',
          'Distinct IDs remove the duplicate R8 rows, but R10 has already disappeared. Count before the join to retain it.')
      )
    ],
    takeaway: 'Keep one row per request for request metrics. Use operation and parent IDs to follow individual calls. A join can both multiply and drop requests.'
  }
}
