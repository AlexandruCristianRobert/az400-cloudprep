export default {
  '1.1': {
    question: 'Two teams share one bug. Which change should close it?',
    principle: 'Give the report one home and make that record visible wherever people plan work. Then separate progress updates from the event that actually meets the acceptance criteria. A link can tell a reviewer what changed even when the work is still open.',
    walkthrough: [
      {
        label: 'Choose a home',
        action: 'Log issue 73 in `north/maps`. The acceptance check says that saved routes must open offline on both web and mobile. Add the issue to a GitHub Project and give it a Priority field of High.',
        why: 'Issues carry the discussion and acceptance check. A Project can show live issues and pull requests from several repositories in one filtered view. Copying the issue text into another tracker would create two versions to maintain.'
      },
      {
        label: 'Invite feedback early',
        action: 'In `north/web`, create a short branch from main and open a draft pull request, a proposed merge. Include `Related to north/maps#73` in the description. Ask mobile engineers to subscribe to the issue and review the offline data format.',
        why: 'The reference makes the conversation discoverable. The draft invites comments while work is incomplete. Merging this first change should leave the shared issue open.'
      },
      {
        label: 'Close on the final change',
        action: 'Once web is merged and both clients pass the offline check, put `Closes north/maps#73` in the mobile pull request description. Target its default branch, review the change, merge and check the issue timeline.',
        why: 'With automatic closure enabled, GitHub recognizes the closing keyword for a pull request into the default branch. The owner and repository identify the right issue across repositories.'
      },
      {
        label: 'Keep delivery visible',
        action: 'Set a Project workflow to mark closed issues Done. If the release team also tracks deployment in connected Azure Boards, include `AB#904` in the pull request description and leave that delivery item open until production verification.',
        why: 'Code completion and production delivery are separate events. The release manager can now see exactly which evidence is still missing.'
      }
    ],
    comparisons: [
      { option: 'GitHub Flow', when: 'Use a short branch, pull request, review and merge for a small change to the default branch.', limit: 'A supported older version can still need its own reviewed backport.' },
      { option: 'GitHub Issue', when: 'Keep the failure, owner, acceptance criteria and discussion together.', limit: 'A single issue cannot give a portfolio view across teams.' },
      { option: 'GitHub Project', when: 'Group issues by priority or status and automate routine updates.', limit: 'Changing a custom status alone provides no proof of deployment.' },
      { option: 'Azure Boards link', when: 'Use `AB#904` to link an existing work item to a connected GitHub change.', limit: 'A GitHub issue reference such as `#904` uses a different numbering system.' }
    ],
    sources: [
      { name: 'Link pull requests to issues', url: 'https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue' },
      { name: 'GitHub Projects and views', url: 'https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects' },
      { name: 'Project workflow automation', url: 'https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations' },
      { name: 'Connect GitHub changes to Azure Boards', url: 'https://learn.microsoft.com/en-us/azure/devops/boards/github/link-to-from-github?view=azure-devops' }
    ],
    transfer: ['cp-flow-path', 'cp-portfolio', 'cp-draft', 'cp-cross-repo', 'cp-two-trackers']
  },

  '1.2': {
    question: 'The dashboard shows zero open defects. Why are testers still blocked?',
    principle: 'A chart can only describe the records its query returns. Start with a question someone can act on. Decide which team, time window and work items belong in the answer, then verify the list behind the chart.',
    walkthrough: [
      {
        label: 'Check the population',
        action: 'Team East expects eight active bugs in its current sprint. The shared query uses `Assigned To = @Me`. Open it as the release manager, who owns none of those eight bugs.',
        why: 'The viewer supplies the meaning of `@Me`. Zero is accurate for that person. The release decision needs the whole team.'
      },
      {
        label: 'Create a moving filter',
        action: 'In Azure Boards on the web, create a flat list. Set Work Item Type to Bug, State to Active, Area Path under the East team’s area and Iteration Path to `@CurrentIteration` for Team East. Remove the assignee filter.',
        why: 'The area selects the work and the team calendar supplies the sprint. A fixed sprint name would leave the chart looking at the old period after rollover.'
      },
      {
        label: 'Test the chart',
        action: 'Save under Shared Queries. In Chart for Work Items, group by Assigned To and count work items. Three belong to Jo, two to Lin and three have no owner. Open one known bug from each group.',
        why: 'The total reconciles to eight. The actionable finding is the three unassigned bugs. A query returning linked parents and children would need a different presentation.'
      },
      {
        label: 'Check the release evidence',
        action: 'The same sprint has 90 tests passed, 6 failed and 4 skipped. If the release rule requires 95% of executed tests to pass, report `90 / 96 = 93.75%` and hold the release.',
        why: 'A defect count describes open work. A pass rate measures outcomes among tests that ran. Keeping the denominator visible prevents a quiet dashboard from overriding failed tests.'
      }
    ],
    comparisons: [
      { option: 'Planning', when: 'Use sprint burndown to compare work remaining with time left.', limit: 'Added scope can make the line rise even while the team finishes work.' },
      { option: 'Development', when: 'Measure time from review request to first review to find feedback delays.', limit: 'Exclude draft time if the clock starts at readiness for review.' },
      { option: 'Testing', when: 'Track executed tests and failure rate together.', limit: 'A high pass rate can hide an entire skipped suite.' },
      { option: 'Security', when: 'Count unresolved high-severity findings older than the agreed repair window.', limit: 'Total findings mix urgent exposure with lower-risk backlog.' },
      { option: 'Delivery', when: 'Divide production changes requiring intervention by production changes deployed.', limit: 'Failed build attempts never reached production and belong in a separate measure.' },
      { option: 'Operations', when: 'Measure outage start to restored service for each incident.', limit: 'A short detection interval can still precede a long recovery.' }
    ],
    sources: [
      { name: 'Query by sprint and team', url: 'https://learn.microsoft.com/en-us/azure/devops/boards/queries/query-by-date-or-current-iteration?view=azure-devops' },
      { name: 'Configure a chart for work items', url: 'https://learn.microsoft.com/en-us/azure/devops/report/dashboards/configure-chart-work-items-widget?view=azure-devops' },
      { name: 'Azure DevOps dashboard widgets', url: 'https://learn.microsoft.com/en-us/azure/devops/report/dashboards/widget-catalog?view=azure-devops' }
    ],
    transfer: ['cp-team-query', 'cp-iteration', 'cp-dashboard-pair', 'cp-defects', 'cp-weighted-failure']
  },

  '1.3': {
    question: 'A release announcement created two support tickets. Where should the fix go?',
    principle: 'A webhook is a message sent to a web address when something happens. A sender can deliver one event more than once. Give the receiver a way to recognize a repeat, and write down which part of the system takes responsibility for the event.',
    walkthrough: [
      {
        label: 'Follow the message',
        action: 'The GitHub delivery log shows two requests with `X-GitHub-Delivery` value `9af2…`. Both carry the release event and the `published` action. The receiver took 16 seconds to create a ticket before a maintainer redelivered the event.',
        why: 'The repeated delivery identifier ties both requests to the same event. Filtering on published releases helps with unrelated traffic but still admits both requests.'
      },
      {
        label: 'Accept work safely',
        action: 'Verify the GitHub signature against the original request body. Check the event and action. Save the work to a durable inbox with a unique key on the delivery identifier, then return `202 Accepted` promptly.',
        why: 'A single insert with a uniqueness check handles two requests arriving together. A separate lookup followed by an insert could let both workers pass. Acknowledge only after storage succeeds.'
      },
      {
        label: 'Handle retries',
        action: 'Have the worker use the delivery identifier as the ticket service’s duplicate-prevention key where supported. Repeat the same delivery twice, then send a new one. Expect two tickets in total.',
        why: 'The inbox handles repeated webhooks. The ticket key covers a worker that created a ticket and then stopped before recording success.'
      },
      {
        label: 'Document the contract',
        action: 'In the GitHub runbook, put `flowchart LR` and the next line `GitHub --> Inbox --> Worker --> Support` inside a Mermaid code block. Use OpenAPI, a format for describing web interfaces, to document the 202 response and how to look up processing status.',
        why: 'The diagram shows the handoff. The interface description tells callers that acceptance comes before ticket creation. Link the runbook from the release notes using a relative Markdown link where the files travel together.'
      }
    ],
    comparisons: [
      { option: 'Teams integration', when: 'Use the Azure Boards app to create work from a conversation and follow changes in a channel.', limit: 'A channel subscription cannot implement the receiver’s duplicate handling.' },
      { option: 'Azure DevOps service hook', when: 'Send a filtered build or work item event to another system.', limit: 'GitHub’s delivery header belongs to GitHub. Inspect the event contract of each sender.' },
      { option: 'Git history', when: 'Use `git log v2.1..v2.2 --oneline` to list commits reachable from the new tag but absent from the previous one.', limit: 'A list of commits still needs curation for customers.' },
      { option: 'Wiki and interface documentation', when: 'Use a wiki for recovery steps and OpenAPI for the application programming interface (API), including response schemas.', limit: 'A process diagram cannot tell a client generator the type of a response field.' }
    ],
    sources: [
      { name: 'GitHub webhook delivery practices', url: 'https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks' },
      { name: 'Mermaid diagrams on GitHub', url: 'https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams' },
      { name: 'Azure DevOps webhooks', url: 'https://learn.microsoft.com/en-us/azure/devops/service-hooks/services/webhooks?view=azure-devops' },
      { name: 'Azure Boards in Teams', url: 'https://learn.microsoft.com/en-us/azure/devops/boards/integrations/boards-teams?view=azure-devops' }
    ],
    transfer: ['cp-hook-delay', 'cp-hook-repeat', 'cp-hook-service', 'cp-diagram-dependency', 'cp-delivery']
  }
}
