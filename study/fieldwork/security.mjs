import { code, flow, table, step, solve, retry } from './author.mjs'

export default {
  '4.1': {
    title: 'Separate senders from readers',
    brief: 'A venue’s public kiosk adds requests to an Azure Storage queue. A private worker retrieves and deletes them. Today both run with the same managed identity, so the kiosk can read other guests’ requests.',
    source: 'https://learn.microsoft.com/en-us/azure/role-based-access-control/built-in-roles/storage#storage-queue-data-message-processor',
    steps: [
      step(
        'Separate the principals',
        'Both compute resources are rebuilt nightly. Prepare stable, independent access grants before the replacements exist. The shared identity must leave both workloads.',
        'Permissions apply to a principal. Two programs using the same principal inherit the same Azure role assignments.',
        flow('Today’s identity path', 'Kiosk and worker', 'Shared identity', 'Queue contributor'),
        retry('Keep one identity and give each app a different client-side label.',
          'Changing a label leaves the same Azure principal on both requests. The kiosk can still exercise the worker’s grants.'),
        solve('Replace the shared identity with two user-assigned identities.',
          'The kiosk and worker now have different principals whose lifetimes are independent of their hosts. Each can receive its own queue role.'),
        retry('Create a separate system-assigned identity on each replacement.',
          'Those identities would be distinct but tied to the new hosts. The team needs to grant access before the hosts exist.')
      ),
      step(
        'Limit the public kiosk',
        'Grant the smallest built-in role and scope that lets the kiosk add messages only to requests. The storage account also contains a staff queue.',
        'Evaluate the operation and the resource boundary separately. A narrow role can still be assigned too broadly.',
        table('Kiosk access contract', ['Queue', 'Add', 'Read'],
          ['requests', 'Allow', 'Deny'], ['staff', 'Deny', 'Deny']),
        retry('Storage Queue Data Contributor on requests',
          'The scope is right, but this role also permits reading and deleting messages. Select a role limited to adding them.'),
        solve('Storage Queue Data Message Sender on requests',
          'The kiosk can add a request. Tests confirm it cannot peek at requests or add messages to staff.'),
        retry('Storage Queue Data Message Sender on the account',
          'The sender role would apply to both queues. Scope the grant to the specific queue receiving guest requests.')
      ),
      step(
        'Finish processing safely',
        'The worker has a valid token and can peek at a request. Its read-only role cannot remove completed messages. Replace that role without granting permission to send new requests.',
        'Receiving and deleting a message requires a data operation beyond inspecting it. Check the action that failed.',
        table('Worker probe · requests queue', ['Operation', 'Observed', 'Required'],
          ['Peek', 'Allowed', 'Allow'], ['Retrieve and delete', 'Denied', 'Allow'], ['Add', 'Denied', 'Deny']),
        solve('Storage Queue Data Message Processor on requests',
          'The worker can retrieve and delete processed messages while the add operation stays denied. The kiosk keeps its independent sender role.'),
        retry('Storage Queue Data Message Sender on requests',
          'This grants the add operation and still leaves the worker unable to remove completed messages. Follow the processing path.'),
        retry('Storage Queue Data Contributor on requests',
          'It can finish the job, but it can also add messages. The worker only needs to process the existing queue.')
      )
    ],
    takeaway: 'Choose a principal with the right lifetime, a role containing only the required operations, and a scope limited to the intended resource. Test denied actions as well as allowed ones.'
  },

  '4.2': {
    title: 'Repair a failed token exchange',
    brief: 'A GitHub Actions job deploys a weather feed to Azure without a stored password. Login fails after a move to the protected environment Prod:East. Diagnose the exchange using only nonsecret claim metadata.',
    source: 'https://docs.github.com/en/actions/reference/security/oidc',
    steps: [
      step(
        'Locate the failure',
        'Choose the next check. The release job is already approved, and no request has reached the Azure resource group.',
        'Separate GitHub issuing an identity token, Entra accepting it, and Azure authorizing a resource operation.',
        flow('Run 316 · login trace', 'Environment approved', 'OIDC token issued', 'Entra: no matching federated credential'),
        solve('Compare issuer, audience and subject with Entra’s trust record.',
          'The issuer and audience match. A sanitized comparison shows the environment segment of the subject differs from the credential in Entra.'),
        retry('Enable id-token: write for every job in the workflow.',
          'This job already obtained an identity token. Expanding token permissions elsewhere cannot fix the exchange.'),
        retry('Grant the deployment identity Contributor on the resource group.',
          'Resource authorization comes after sign-in. A broader role cannot make Entra accept a mismatched assertion.')
      ),
      step(
        'Match the environment exactly',
        'This repository uses the displayed GitHub subject format. Only the protected Prod:East environment should qualify. Choose the exact subject to register in Entra.',
        'Distinguish the colons that separate claim fields from the colon inside the environment name.',
        code('Subject prefix · repo:climate/feed:', 'Example name        Test:West\nIssued suffix       environment:Test%3AWest\nProduction name     Prod:East\nConfigured suffix   environment:Prod:East'),
        retry('repo:climate/feed:environment:Prod:East',
          'That repeats the raw colon inside the environment name. Check how GitHub encoded the colon in Test:West.'),
        solve('repo:climate/feed:environment:Prod%3AEast',
          'The encoded colon matches the issued subject. Entra now exchanges the GitHub identity token for a short-lived Azure access token.'),
        retry('repo:climate/feed:ref:refs/heads/main',
          'This describes a branch context. The deployment job names an environment, and its actual subject uses that environment.')
      ),
      step(
        'Constrain future releases',
        'Login now works. Only main may deploy through Prod:East, even if a contributor edits another branch’s workflow. Keep ordinary tests available to all branches.',
        'The trusted subject identifies the environment. Determine which control decides who may enter it.',
        table('Release boundaries', ['Setting', 'Current value'],
          ['Environment', 'Prod:East'], ['Allowed branches', 'All'], ['Release job', 'id-token: write'], ['Test job', 'contents: read']),
        solve('Restrict the environment to the selected branch main.',
          'A job from a feature branch cannot enter Prod:East. Tests still run, and the approved main job can obtain a token without a long-lived Azure password.'),
        retry('Add a main comparison only to the workflow file.',
          'The contributor can edit that file. Enforce the branch restriction in the environment settings outside the branch’s workflow.'),
        retry('Limit checkout to main after the deployment job starts.',
          'Checking out a different revision does not restrict which workflow can enter the environment. Apply the rule before the job begins.')
      )
    ],
    takeaway: 'Follow token issuance, trust matching and resource access in order. When a subject names an environment, protect entry to that environment independently.'
  },

  '4.3': {
    title: 'Make dependency review enforce policy',
    brief: 'A pull request adds an image converter. The team already requires the GitHub dependency review check, yet a high-severity finding passes. Repair the check and review the proposed replacement.',
    source: 'https://github.com/actions/dependency-review-action#configuration-options',
    steps: [
      step(
        'Explain a green warning',
        'The action reports a new high-severity runtime vulnerability. Make this finding fail the existing required check while keeping moderate findings below the blocking threshold.',
        'A required status can block a merge only when its producer returns a failure.',
        code('Dependency review · action inputs', 'with:\n  fail-on-severity: high\n  fail-on-scopes: runtime\n  warn-only: true'),
        solve('Set warn-only to false and keep the high threshold.',
          'The action now fails for the vulnerable runtime package. The required check blocks this PR and the high threshold still leaves moderate findings below the gate.'),
        retry('Set fail-on-severity to moderate and keep warn-only.',
          'Warning mode still completes successfully. Lowering the threshold would also change which findings the team wants to block.'),
        retry('Require the same green status in a second ruleset.',
          'The producer still reports success. Requiring a passing check twice cannot turn a warning into a failure.')
      ),
      step(
        'Include build tools',
        'The author replaces the runtime package. A new critical finding affects a development tool used in CI. Extend the check to both known scopes without changing the severity threshold.',
        'Severity determines how serious a finding is. Scope determines which dependency groups can fail the check.',
        table('Updated dependency diff', ['Dependency', 'Scope', 'Severity'],
          ['Image library', 'runtime', 'Moderate'], ['Converter CLI', 'development', 'Critical']),
        retry('Change fail-on-severity to critical for runtime.',
          'The development tool is still outside the selected scope. The new threshold would also stop blocking high runtime findings.'),
        retry('Set fail-on-scopes to development only.',
          'The tool would be covered, but the original runtime protection would disappear. Keep the existing scope too.'),
        solve('Set fail-on-scopes to runtime, development.',
          'The critical tool now blocks the PR. Track the moderate issue separately using the dependency diff.')
      ),
      step(
        'Check the replacement',
        'The action also permits only MIT or Apache-2.0 licenses. Each option meets the functional requirement. Which replacement satisfies all configured checks?',
        'Apply the vulnerability threshold and the license list independently. Passing one cannot compensate for failing the other.',
        table('New development tools', ['Tool', 'Highest finding', 'License'],
          ['Pixel', 'Moderate', 'MIT'], ['Shade', 'None', 'BSD-3-Clause'], ['Tint', 'High', 'Apache-2.0']),
        solve('Replace the converter with Pixel.',
          'Pixel meets the license policy and has no finding at or above high. Dependency review passes, and the team records the moderate issue for follow-up.'),
        retry('Replace the converter with Shade.',
          'Shade has no reported vulnerability, but its license falls outside this project’s configured allow list.'),
        retry('Replace the converter with Tint.',
          'The license is allowed. The high finding now blocks the development scope because that scope was added to the check.')
      )
    ],
    takeaway: 'A merge gate needs a meaningful failure status and a rule requiring it. Test the severity, dependency scopes and license policy with examples that should pass and fail.'
  }
}
