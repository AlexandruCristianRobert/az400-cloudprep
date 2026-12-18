import { chart, code, flow, table, step, solve, retry } from './author.mjs'

export default {
  '3.4': {
    title: 'Follow a signed package through YAML',
    brief: 'A signing service returns the ID of an existing package at runtime. An Azure Pipelines distribution job accidentally fetched the latest package instead. Carry the exact ID across two jobs in one stage.',
    source: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/process/set-variables-scripts?view=azure-devops',
    steps: [
      step(
        'Publish the runtime value',
        'The signing step already has a YAML name. Its log shows pkg-84, but a later job cannot read the value. Edit the logging command to make this step a producer.',
        'Printing a value, setting a variable for later steps, and exposing a job output have different scopes.',
        code('Current producer · Sign job', '- job: Sign\n  steps:\n  - bash: |\n      id=$(./sign)\n      echo "##vso[task.setvariable variable=packageId]$id"\n    name: stamp'),
        solve('Set isOutput=true alongside variable=packageId.',
          'With variable=packageId;isOutput=true inside the brackets, Sign exposes stamp.packageId to dependent jobs. The package stays in the signing service.'),
        retry('Add displayName: packageId to the Bash step.',
          'A display name changes the label in the run log. The variable is still local to the producing job.'),
        retry('Export packageId as a Bash environment variable.',
          'A shell export reaches child processes of that shell. A separate Azure Pipelines job gets its own execution context.')
      ),
      step(
        'Read the named output',
        'Fill the gap on the package line so the distribution command receives pkg-84. Sign and Send are ordinary jobs in the same stage.',
        'Locate the producing job, its named step, and the variable. The value exists only after the producer runs.',
        code('Consumer · Send job', '- job: Send\n  dependsOn: Sign\n  variables:\n    package: ?\n  steps:\n  - bash: ./distribute "$PACKAGE_ID"\n    env:\n      PACKAGE_ID: $(package)'),
        retry("$[ dependencies.stamp.outputs['Sign.packageId'] ]",
          'stamp names a step. The first lookup needs the job named in dependsOn, then the producing step and variable.'),
        retry("${{ variables['stamp.packageId'] }}",
          'Template expressions are evaluated while Azure Pipelines builds the plan. The signing service has not returned an ID yet.'),
        solve("$[ dependencies.Sign.outputs['stamp.packageId'] ]",
          'Send resolves the output at runtime. The macro then maps pkg-84 into PACKAGE_ID, so the script fetches that exact signed package.')
      ),
      step(
        'Fail safely on an empty ID',
        'On a later run the signer exits successfully but emits an empty ID. The distributor defaults to latest on empty input. Insert a Bash guard that fails the step before any upload.',
        'In Bash, test -n checks for text and test -z checks for an empty string. The command after || runs if the test fails. echo prints a message. exit 1 stops the script with failure.',
        code('Send · PACKAGE_ID is an empty string', '- bash: |\n    # insert guard here\n    ./distribute "$PACKAGE_ID"\n  env:\n    PACKAGE_ID: $(package)'),
        retry('test -z "$PACKAGE_ID" || exit 1',
          'The -z test succeeds for an empty string. That lets the dangerous fallback run and rejects a valid package ID.'),
        retry('test -n "$PACKAGE_ID" || echo "Missing ID"',
          'The warning prints but the shell continues to the distributor. A failed guard must stop the step.'),
        solve('test -n "$PACKAGE_ID" || exit 1',
          'An empty value fails the length check and exits before distribution. A valid ID passes through unchanged. The run can no longer publish latest by accident.')
      )
    ],
    takeaway: 'A named step emits an output, a dependent job maps it at runtime, and the consuming script validates the value before it acts.'
  },

  '3.5': {
    title: 'Switch the workers as well as the website',
    brief: 'A photo lab is moving from blue to green. Each environment has a website and a worker that reads print orders from a queue. Only one version may process real orders at a time.',
    source: 'https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments',
    steps: [
      step(
        'Find the untested path',
        'Both environments can handle the full load. Before any customer exposure, prove that green can turn an order into the correct print layout.',
        'An HTTP success only tells you about the path that the probe actually exercised.',
        chart('Green readiness checks', 'passes', { 'Home page': 30, 'Submit API': 12, 'Worker output': 0 }),
        retry('Increase the green home-page probe to 100 requests.',
          'More HTTP responses still leave the background renderer untested. Follow a sample order to its finished layout.'),
        solve('Inspect a sample print sent through a test queue.',
          'Green produces the expected reference print without touching customer orders. The worker now has evidence of its own.'),
        retry('Start green on the live queue with HTTP traffic at zero.',
          'Queue consumers can take orders without receiving HTTP requests. Green could process real work during the test.')
      ),
      step(
        'Hand over the live queue',
        'The queue buffers orders during a brief pause. Both versions use the same message format. Switch processing without letting the two worker versions overlap.',
        'A load balancer controls incoming web requests. Queue reads and work already in progress need a separate handover.',
        table('Before cutover', ['Environment', 'HTTP', 'Workers'],
          ['Blue', '100%', '3 in flight'], ['Green', '0%', 'Test only']),
        solve('Stop new blue reads, drain its three orders, then start green.',
          'Blue finishes its in-flight work before green begins reading the live queue. New orders wait briefly, and the team switches HTTP traffic to green.'),
        retry('Switch HTTP to green and let both versions read until blue is idle.',
          'Blue can take fresh orders from the shared queue even after its website loses traffic. Stop new reads before draining.'),
        retry('Start green on live work while blue finishes the last three orders.',
          'The workers could process real orders at the same time. The queue can safely buffer new work until blue finishes.')
      ),
      step(
        'Recover after a bad batch',
        'A rare paper size fails on green. Blue still supports the live message format. Return to blue and correct only the affected layouts. No jobs are in flight.',
        'Switching future requests and repairing stored results are separate actions. Follow each order ID once.',
        table('Green output audit', ['Order IDs', 'State'],
          ['81–88', 'Correct'], ['89–90', 'Wrong crop, held'], ['91–95', 'Still queued']),
        retry('Restore blue HTTP routing and let green finish the queue.',
          'Green would keep producing faulty layouts. The two held orders would also remain incorrect.'),
        solve('Switch both paths back to blue and regenerate only 89–90.',
          'Green stops reading. Blue takes the queued work and replaces the two held layouts. The eight good orders stay untouched.'),
        retry('Switch both paths back to blue and replay all orders from 81.',
          'Replaying good work risks duplicate prints. The audit already isolates the two stored results that need correction.')
      )
    ],
    takeaway: 'A blue-green switch must cover every path that reaches customers. Traffic routing cannot repair work the old or new version has already written.'
  },

  '3.6': {
    title: 'Roll out reserved library pickups',
    brief: 'A library adds optional pickup lockers to its .NET reservation service. Old and new replicas share one database. The pilot uses Azure App Configuration targeting and must leave ordinary desk pickup working.',
    source: 'https://learn.microsoft.com/en-us/azure/azure-app-configuration/feature-management-dotnet-reference#targeting-exclusion',
    steps: [
      step(
        'Keep old writers working',
        'Only v2 knows about LockerId. Choose a first migration that lets v1 keep inserting reservations and preserves the meaning of older rows.',
        'Try each proposed schema with the old INSERT and with a reservation that has no locker.',
        code('Current v1 write', 'INSERT INTO Holds (BookId, MemberId)\nVALUES (714, 33)\n\n-- NULL locker means desk pickup'),
        retry('Add a required LockerId with no default before deploying v2.',
          'Old inserts omit the new column, and existing holds have no value for it. A required field needs a compatible value during the rollout.'),
        solve('Add nullable LockerId once, then ship v2 with offers off.',
          'The migration runs before the app rollout. Existing and v1-created holds use NULL for desk pickup, and v2 can read both record shapes.'),
        retry('Default every existing and future reservation to locker 1.',
          'The old INSERT would succeed but silently reserve the same locker for desk pickups. Preserve the existing meaning of a hold.')
      ),
      step(
        'Protect one exception',
        'All replicas now run v2. Enable lockers for every Pilot member except Jo, who opted out. Everyone outside Pilot must keep desk pickup.',
        'A group can include a person indirectly. Consider how a targeting exclusion interacts with group membership.',
        table('Targeting filter · default rollout 0%', ['Member', 'Group', 'Expected'],
          ['Lin', 'Pilot', 'On'], ['Jo', 'Pilot', 'Off'], ['Sal', 'General', 'Off']),
        solve('Set Pilot to 100% and put Jo in Exclusion.Users.',
          'Exclusion takes priority over membership. After refresh, Lin sees lockers, Jo stays on desk pickup and the default keeps Sal out.'),
        retry('Set Pilot to 100% and omit Jo from the individual Users list.',
          'Jo still qualifies through Pilot. Removing an explicit inclusion leaves the group route open.'),
        retry('Set Pilot to 50% and explicitly include Lin.',
          'Halving the group rollout cannot guarantee Jo stays out or that every other pilot member gets access.')
      ),
      step(
        'Pause without losing bookings',
        'A locker controller goes offline. Stop new locker offers while preserving the reservations people already made. Existing pickup codes are read independently of the offer flag.',
        'A flag affects code that evaluates it. Stored assignments and older flag values have separate lifetimes.',
        flow('10:05 incident', '14 active locker holds', 'Controller fails', 'One replica still caches On'),
        solve('Disable offers, verify refresh and retain the 14 holds.',
          'After refresh all replicas stop offering new lockers. Staff can still inspect the 14 assignments and arrange collection without losing the booking history.'),
        retry('Turn the flag off and declare all replicas updated immediately.',
          'A replica with a cached value can still offer a locker. Check each refreshed instance before declaring the pause effective.'),
        retry('Drop LockerId to force every user back to desk pickup.',
          'The 14 assignments would disappear and v2 still expects the column. Keep the data needed to honor existing bookings.')
      )
    ],
    takeaway: 'Expand the schema before changing writers. Use targeting to control exposure and verify refresh during a pause. Preserve data that current bookings still require.'
  }
}
