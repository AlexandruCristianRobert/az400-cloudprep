"""Each scene is a heading and a sequence of synchronized spoken cues."""

LESSONS = [
    dict(
        id="lead-cycle", theme="1.2", title="Lead time vs. cycle time",
        description="Follow a bug across Azure Boards and find the wait that a cycle time chart can hide.",
        source="https://learn.microsoft.com/en-us/azure/devops/report/dashboards/cycle-time-and-lead-time?view=azure-devops",
        scenes=[
            ("How long did the fix take?", [
                "A customer reports a checkout bug on Monday morning.",
                "Your team starts work on Wednesday and closes the bug on Friday.",
                "Was that two days of waiting, two days of work, or four days in total?",
            ]),
            ("Measure the full wait", [
                "In Azure Boards, lead time starts when you create the work item.",
                "It ends when that item reaches a completed state.",
                "From Monday at nine to Friday at nine, that's four elapsed days.",
            ]),
            ("Start the clock again", [
                "Cycle time starts when the bug first moves into progress.",
                "From Wednesday to Friday, the cycle time is two days.",
                "Even if the fix spent a day waiting for review, that day still counts.",
            ]),
            ("Look for the missing days", [
                "Now subtract cycle time from lead time for this bug.",
                "Those two extra days passed before the team started work.",
                "If you see that pattern across the backlog, investigate the intake queue.",
                "Faster builds alone might leave that delay untouched.",
            ]),
            ("What if the bug reopens?", [
                "Imagine the bug reopens on Saturday and closes again on Sunday.",
                "Pause here. Which metric runs from Wednesday to Sunday?",
            ]),
            ("Count to the final completion", [
                "Cycle time is now four days, from the first start to the final close.",
                "Lead time spans all six days since creation.",
                "Choose the lead time widget for the whole wait.",
                "Choose the cycle time widget for elapsed time after work begins.",
            ]),
        ],
    ),
    dict(
        id="guard-main", theme="2.1", title="Protecting the main branch",
        description="Set review and build policies in Azure Repos, then predict what happens after a new commit.",
        source="https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies?view=azure-devops",
        scenes=[
            ("Can this change merge?", [
                "A developer opens a pull request into the main branch in Azure Repos.",
                "The change needs two independent approvals and a passing test build.",
                "A new push should invalidate both approvals. Where do you enforce this?",
            ]),
            ("Protect the target branch", [
                "Open Branches in Azure Repos and select the policies for main.",
                "That protects the destination across incoming feature branches.",
                "Check who can bypass policies, both on direct pushes and on completion.",
            ]),
            ("Require two independent votes", [
                "Set the minimum reviewer count to two.",
                "Leave the option to count the author's own approval turned off.",
                "For new commits, choose to reset all code reviewer votes.",
                "Requiring one fresh approval alone would allow an older vote to count.",
            ]),
            ("Make tests a blocking check", [
                "Next, add a build validation policy with the test pipeline.",
                "Use the automatic trigger and mark the policy as required.",
                "An optional build can warn reviewers without blocking a merge.",
            ]),
            ("One more commit arrives", [
                "Both reviewers approve. The tests pass.",
                "Then the author pushes one more commit. The new build succeeds.",
                "Can the author complete the pull request now? Take a moment.",
            ]),
            ("Check the latest revision", [
                "No. That push reset both votes, even though the build is green.",
                "Two eligible reviewers must approve the updated code.",
                "On exam questions, separate the number of votes from their freshness.",
                "Then check whether the automated validation is actually required.",
            ]),
        ],
    ),
    dict(
        id="artifacts", theme="3.1", title="Artifacts vs. caches",
        description="Pass a tested build to the release job and speed up npm installs in Azure Pipelines.",
        source="https://learn.microsoft.com/en-us/azure/devops/pipelines/release/caching?view=azure-devops",
        scenes=[
            ("Which files must survive?", [
                "A web pipeline takes eight minutes to download packages.",
                "It also rebuilds the app for production after testing a different build.",
                "You need both faster installs and confidence in the release.",
            ]),
            ("Keep the tested output", [
                "Start by building the web app once.",
                "After testing, publish the output directory as a pipeline artifact.",
                "Have the release job download that artifact from the current run.",
                "If it's missing, stop. Building again could produce different files.",
            ]),
            ("Speed up the next run", [
                "Now tackle the repeated download time.",
                "Point the npm cache directory to a folder in the pipeline workspace.",
                "Use the Cache task before the install step to restore that folder.",
            ]),
            ("Choose a useful cache key", [
                "A cache key might include npm, the operating system, and the lock file.",
                "Azure Pipelines hashes the lock file contents for that part of the key.",
                "Caches are immutable. Changing the lock file yields a new key.",
            ]),
            ("Handle a cache miss", [
                "Imagine the cache is empty. Should you stop the pipeline?",
                "No. Run npm ci as usual. It can download missing packages.",
                "That command clears the installed modules folder before installing.",
                "Cache the downloaded packages so the installer can reuse them.",
            ]),
            ("Choose by job requirements", [
                "Ask what happens if the files disappear.",
                "If a later job needs that exact output, publish an artifact.",
                "If the work can be repeated and you just want speed, try a cache.",
                "Measure the savings against the time spent transferring the cache.",
            ]),
        ],
    ),
    dict(
        id="jobs", theme="3.4", title="YAML jobs and conditions",
        description="Trace a release through parallel jobs and catch the condition that could publish a failed build.",
        source="https://learn.microsoft.com/en-us/azure/devops/pipelines/process/conditions?view=azure-devops",
        scenes=[
            ("When can we publish?", [
                "You have three jobs in one Azure Pipelines stage.",
                "Build compiles the app. Lint checks the source independently.",
                "Publish should run only when both succeed on the main branch.",
            ]),
            ("Let independent jobs overlap", [
                "Jobs in a stage can run in parallel unless you add dependencies.",
                "Give Build and Lint separate jobs with no dependency between them.",
                "You'll still need enough parallel job capacity and available agents.",
            ]),
            ("Declare both dependencies", [
                "On Publish, use dependsOn and list Build and Lint.",
                "Now Publish waits for both jobs.",
                "By default, a failed dependency prevents Publish from running.",
            ]),
            ("Check the branch carefully", [
                "You add a condition that compares the source branch to the full main ref.",
                "There's a trap here. A custom condition replaces the default check.",
                "On main, a branch comparison alone can pass even if the build fails.",
            ]),
            ("Keep the success check", [
                "Combine the succeeded function and the branch comparison with AND.",
                "Now the condition needs both a successful result and the right branch.",
                "The dependency list controls order. The condition controls eligibility.",
            ]),
            ("Predict the result", [
                "Try this. Both jobs pass, but the run is on a feature branch.",
                "What happens to Publish?",
                "It's skipped. The branch test is false.",
                "On main, if Build and Lint both pass, Publish can run.",
            ]),
        ],
    ),
    dict(
        id="slots", theme="3.6", title="App Service slot swaps",
        description="Rehearse a deployment, inspect the slot settings and decide how to recover from a bad release.",
        source="https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots",
        scenes=[
            ("Keep checkout available", [
                "Version one of your checkout app is serving customers.",
                "You want to test version two before it receives production traffic.",
                "You also need a quick way back if the new version fails.",
            ]),
            ("Stage the new version", [
                "On a supported Azure App Service plan, create a staging slot.",
                "Each slot has a separate hostname.",
                "Deploy version two to staging and test it through that address.",
                "Keep customer traffic on the production slot for now.",
            ]),
            ("Check which settings travel", [
                "Some application settings move with the code during a swap.",
                "Suppose each slot has its own database connection string.",
                "Mark it as a deployment slot setting so it stays with that slot.",
                "Review the proposed configuration changes before proceeding.",
            ]),
            ("Warm up before routing traffic", [
                "Select staging as the source and production as the target.",
                "App Service applies target settings and warms up the source instances.",
                "Production continues to serve customers while staging gets ready.",
                "Once the instances are ready, App Service switches routing.",
            ]),
            ("Find the previous release", [
                "Production now serves version two. Errors are climbing.",
                "Where is version one, and how could you bring it back?",
            ]),
            ("Swap back when safe", [
                "The staging slot now holds the former production app.",
                "If the old app is still compatible, swap the slots again.",
                "That restores the earlier application code.",
                "A swap cannot undo a database migration. Plan that recovery separately.",
            ]),
        ],
    ),
    dict(
        id="what-if", theme="3.7", title="Preview changes with Bicep",
        description="Run a what-if preview, interpret the proposed resource changes and choose a validation level.",
        source="https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deploy-what-if",
        scenes=[
            ("What would this change?", [
                "A pull request updates a Bicep file for a production resource group.",
                "The reviewer wants to know which live resources would change.",
                "Compiling the file can catch mistakes, but it can't answer that question.",
            ]),
            ("Preview the target group", [
                "In the Azure CLI, run the group-level what-if command.",
                "Specify the target resource group and the Bicep file.",
                "Use the intended parameters so the preview matches the planned release.",
                "Azure Resource Manager predicts changes without applying them.",
            ]),
            ("Inspect the proposed changes", [
                "Imagine the output predicts a new storage account.",
                "It also shows a change to an existing virtual network.",
                "If the request was only for storage, investigate that network change.",
                "Compare the proposed values with the current configuration.",
            ]),
            ("Choose a validation level", [
                "By default, provider validation checks deployment permissions.",
                "A pull request identity might only have read access.",
                "With a recent Azure CLI, provider no RBAC can preview with read access.",
                "It still performs resource provider checks.",
            ]),
            ("Is a clean preview enough?", [
                "That read-only preview succeeds. Does this prove the release can deploy?",
                "No. It hasn't checked the deployment identity's write permissions.",
            ]),
            ("Check the release identity", [
                "Run full provider validation with the deployment identity before release.",
                "Read the diagnostics for resources that could not be evaluated.",
                "An empty change list can hide incomplete analysis.",
                "Review the evidence, then authorize the actual deployment separately.",
            ]),
        ],
    ),
    dict(
        id="federation", theme="4.2", title="Azure sign-in with OIDC",
        description="Follow a GitHub Actions deployment from identity verification to Azure resource permissions.",
        source="https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure",
        scenes=[
            ("Deploy without a client secret", [
                "A GitHub Actions workflow deploys a web app to Azure.",
                "A stored client secret just expired and blocked the release.",
                "How could you remove that secret from the workflow entirely?",
            ]),
            ("Define who Azure can trust", [
                "Use OpenID Connect, also called OIDC.",
                "Create a Microsoft Entra application and its service principal.",
                "Add a federated credential to the application.",
                "Match the GitHub issuer, the expected audience, and the workflow subject.",
            ]),
            ("Limit the deployment context", [
                "Match the exact subject, including owner and repository IDs when present.",
                "For example, bind the subject to one repository and its production environment.",
                "Use that environment in the deployment job.",
                "Protect it with deployment rules so only approved branches can deploy.",
            ]),
            ("Request a short-lived token", [
                "In the job's permissions, set ID token to write.",
                "That lets the job request a signed identity token from GitHub.",
                "The Azure login action exchanges it for a short-lived Azure access token.",
                "Supply the client, tenant, and subscription IDs without a client secret.",
            ]),
            ("Sign-in works. Deployment fails.", [
                "Suppose the token exchange succeeds, but updating the app is forbidden.",
                "Would granting more GitHub repository permissions fix that?",
            ]),
            ("Check authorization in Azure", [
                "No. GitHub token permissions let the job prove its identity.",
                "Azure role assignments control what the service principal can change.",
                "Check that it has the necessary actions at the narrowest suitable scope.",
                "Separate trust, token exchange, and resource access as you troubleshoot.",
            ]),
        ],
    ),
    dict(
        id="failed-requests", theme="5.2", title="Find failed requests with KQL",
        description="Build a five-minute failure chart from Application Insights telemetry in Log Analytics.",
        source="https://learn.microsoft.com/en-us/azure/azure-monitor/reference/tables/apprequests",
        scenes=[
            ("Did errors spike after release?", [
                "You deployed a change at ten fifteen. Customers report checkout failures.",
                "How do you see when failed requests increased during the last hour?",
                "Let's build a query in the Log Analytics workspace for Application Insights.",
            ]),
            ("Start with the right table", [
                "The AppRequests table describes incoming application requests.",
                "Filter TimeGenerated to the past hour using the ago function.",
                "In the workspace schema, this column records when request processing began.",
            ]),
            ("Keep failed requests", [
                "Now keep rows where Success equals false.",
                "That gives you individual failure records.",
                "To see a trend, you need to group these records by time.",
            ]),
            ("Build five-minute buckets", [
                "Use summarize, grouping by the bin function on TimeGenerated.",
                "With five-minute bins, ten seventeen falls into the ten fifteen bucket.",
                "Sum ItemCount to include how many requests each sampled row represents.",
                "A plain count would tell you how many rows were stored.",
            ]),
            ("Plot the result", [
                "Add render timechart to draw the result in Logs.",
                "In this example, the spike starts in the first bucket after deployment.",
                "This gives you a window to investigate. It doesn't prove the cause.",
            ]),
            ("Can we infer a failure rate?", [
                "One last check. Does a higher failure count mean a higher failure rate?",
                "No. Traffic might have doubled.",
                "For a rate, keep successful requests too.",
                "Divide failures by all requests in the same time bucket.",
            ]),
        ],
    ),
]
