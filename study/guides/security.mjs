export default {
  '4.1': {
    question: 'A contractor has Read permission. Why can’t she open the private repository?',
    principle: 'A sign-in identifies the person. The access level controls which product features that person can use. Permissions then control which resources and actions are allowed. Review all three before granting a broader role.',
    walkthrough: [
      {
        label: 'Write down the exact need',
        action: 'Mara needs to inspect one private Azure Repos repository for two weeks. Confirm she signed into the expected Azure DevOps organization and belongs to the project. She can open Boards but cannot see Repos.',
        why: 'A successful sign-in to Boards helps narrow the diagnosis. Her work needs source access only. She has no reason to administer the project or push a change.'
      },
      {
        label: 'Inspect the access level',
        action: 'Check Organization settings, then Users. Mara has Stakeholder access. Assign Basic or another eligible access level that includes private Azure Repos access.',
        why: 'Stakeholder access supports limited work tracking in a private project. Adding repository permissions cannot unlock features missing from that access level.'
      },
      {
        label: 'Limit effective access',
        action: 'Use a project security group for temporary reviewers. Grant Read on the required repository and inspect inherited permissions and other memberships. Confirm that no broader group grants Contribute or access to unrelated repositories.',
        why: 'Teams organize backlogs, areas and iterations. Membership can also bring inherited permissions. The effective permission on the resource is what matters for this review.'
      },
      {
        label: 'Test and expire',
        action: 'Confirm Mara can read the intended repository, cannot push and cannot read another private project’s source. Assign someone to remove the temporary membership after the review and check access again.',
        why: 'Testing the allowed and forbidden actions exposes accidental privilege. A calendar end date has no effect unless the access actually expires or someone removes it.'
      }
    ],
    comparisons: [
      { option: 'GitHub outside collaborator', when: 'Invite a person to one organization repository with the minimum required repository role.', limit: 'Outside collaboration still grants real repository access. Review it when the engagement ends.' },
      { option: 'GitHub Triage', when: 'Let a maintainer manage issues and pull requests without pushing code.', limit: 'Use Read for a reviewer who only needs to inspect source.' },
      { option: 'GITHUB_TOKEN', when: 'Give a GitHub Actions job temporary permissions in its own repository, such as `issues: write` to comment.', limit: 'Specify all required permissions when narrowing the token. An omitted `contents: read` can break private checkout.' },
      { option: 'GitHub App', when: 'Install an integration across selected repositories with explicit permissions and short-lived installation tokens.', limit: 'The app needs installation access to each intended repository.' },
      { option: 'Personal access token', when: 'Use a narrowly scoped, expiring token for a user-bound tool that requires it.', limit: 'The token follows the user’s access and requires rotation. A shared production integration benefits from its own identity.' }
    ],
    sources: [
      { name: 'Azure DevOps access levels', url: 'https://learn.microsoft.com/en-us/azure/devops/organizations/security/access-levels?view=azure-devops' },
      { name: 'Set Azure Repos permissions', url: 'https://learn.microsoft.com/en-us/azure/devops/repos/git/set-git-repository-permissions?view=azure-devops' },
      { name: 'GitHub outside collaborators', url: 'https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-outside-collaborators/adding-outside-collaborators-to-repositories-in-your-organization' },
      { name: 'When to build a GitHub App', url: 'https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps/deciding-when-to-build-a-github-app' }
    ],
    transfer: ['cp-entitlement', 'cp-contract', 'cp-triage', 'cp-token-narrow', 'cp-installation']
  },

  '4.2': {
    question: 'One secret rotated automatically. Why is the new signing password missing?',
    principle: 'A linked Azure Pipelines variable group remembers selected Key Vault secret names. Each run retrieves their latest values. Rotating a value and introducing a new name therefore have different effects. A signing file has its own lifecycle and access controls.',
    walkthrough: [
      {
        label: 'Read the mapping',
        action: 'Variable group `release-secrets` maps `PartnerToken`. The vault now holds a new version of PartnerToken plus a newly created `SigningPin`. The next run reaches the partner successfully but cannot open the signing file.',
        why: 'The new token value arrived through the existing name. SigningPin was never selected in the variable group. Avoid printing either value while diagnosing the failure.'
      },
      {
        label: 'Authorize the minimum',
        action: 'Use an Azure Resource Manager service connection with workload identity federation so Azure can trust the pipeline without a stored client password. Confirm its identity has the required vault secret access. Select SigningPin in the linked group and authorize only the required pipeline.',
        why: 'Federation handles sign-in. Vault permissions control what the identity may retrieve. Pipeline authorization controls which pipeline may use this connection and group.'
      },
      {
        label: 'Protect the file separately',
        action: 'Store `release.pfx` under Secure files in the Azure Pipelines library. Restrict its use and add a resource-owner approval. Download it only in the signing job. For renewal, upload a separately named replacement, set its checks and update the reference.',
        why: 'A certificate file and its password need different handling. A linked variable group maps vault secrets. Secure files have their own permissions and do not support overwriting the contents in place.'
      },
      {
        label: 'Verify without leaking',
        action: 'Map the secret into the signing step using `env: { SIGNING_PIN: $(SigningPin) }` and configure the tool to read the environment variable. Disable verbose tracing. Check the signature on a harmless test package and inspect the logs for accidental disclosures.',
        why: 'A successful signature proves the combination worked. Logging an entire environment or passing credentials as command arguments creates extra exposure. Masking cannot reliably hide fragments or transformed values.'
      }
    ],
    comparisons: [
      { option: 'Vault secret', when: 'Store a password or token whose value an authorized consumer must retrieve.', limit: 'Every consumer that reads the value can potentially disclose it.' },
      { option: 'Vault key', when: 'Authorize a cryptographic operation such as signing with a key kept in the vault.', limit: 'A tool expecting a local certificate file needs an integration that supports remote signing.' },
      { option: 'Vault certificate', when: 'Manage certificate issuance, lifetime and renewal as a certificate object.', limit: 'A linked variable group cannot directly map certificate or key objects.' },
      { option: 'Federated identity', when: 'Exchange a short-lived workload token for Azure access bound to a trusted pipeline or GitHub job.', limit: 'A third-party service that still expects its own password needs separate secret management.' }
    ],
    sources: [
      { name: 'Map Key Vault secrets to a variable group', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/library/link-variable-groups-to-key-vaults?view=azure-devops' },
      { name: 'Secure files in Azure Pipelines', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/library/secure-files?view=azure-devops' },
      { name: 'Connect an Azure pipeline to Azure', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/library/connect-to-azure?view=azure-devops' },
      { name: 'Protect secrets in pipelines', url: 'https://learn.microsoft.com/en-us/azure/devops/pipelines/security/secrets?view=azure-devops' }
    ],
    transfer: ['cp-variable-snapshot', 'cp-vault-object', 'cp-file-boundary', 'cp-structured-mask', 'cp-secure-rotation']
  },

  '4.3': {
    question: 'CodeQL ran in a container. Why is the deployed image still vulnerable?',
    principle: 'A container can supply tools for a job or be the product that customers run. CodeQL examines application source using a build environment. An image scanner examines the contents of the finished image, including packages inherited from its base operating system.',
    walkthrough: [
      {
        label: 'Identify the two images',
        action: 'A GitHub Actions workflow uses a compiler image for its build job. It publishes a smaller runtime image with digest `sha256:a81…`. A digest is a fingerprint of image contents. Record both references and the source revision.',
        why: 'The compiler and runtime images contain different packages. Evidence about one cannot establish the contents of the other.'
      },
      {
        label: 'Trace source analysis',
        action: 'For a compiled project using manual build mode, set the job’s `container.image` to the compatible build image. Check out the code, initialize CodeQL, compile inside the same job container and run the analysis action. Check the repository’s code scanning results.',
        why: 'The analyzer needs to observe the relevant build. Starting a separate unmanaged build container can hide the compiler invocation. A clean source result still leaves the runtime image to inspect.'
      },
      {
        label: 'Check the shipped layers',
        action: 'Scan the exact runtime image after the build and compare the reported digest with the deployment manifest. The finding belongs to a base operating system package. Rebuild from a patched base, rescan, deploy the new digest and verify the running workload.',
        why: 'A new image in the registry leaves old running instances untouched. Keep registry assessment active because later advisories can affect images built weeks earlier.'
      },
      {
        label: 'Connect findings to production',
        action: 'For GitHub, connect the organization in Microsoft Defender for Cloud. Confirm GitHub Advanced Security licensing and enable Defender Cloud Security Posture Management on the subscription for the integration. Verify the repository links to the expected deployed workload.',
        why: 'The integration adds production context to findings. A security team can distinguish an exposed workload from a dormant repository, then route the repair to the responsible developers.'
      },
      {
        label: 'Translate to Azure Repos',
        action: 'For an Azure Repos Git project, enable the relevant GitHub Advanced Security for Azure DevOps features. Add CodeQL initialization before compilation and analysis after it. Include dependency scanning and configure build validation plus a required status check on the target branch.',
        why: 'Each platform has its own enablement and enforcement controls. For a policy covering newly introduced high or critical alerts, verify `AdvancedSecurity/NewHighAndCritical` on a validation run.'
      }
    ],
    comparisons: [
      { option: 'Secret protection', when: 'Block supported credential patterns on push and review existing secret alerts.', limit: 'Rotate a real exposed credential even if a later commit removes it.' },
      { option: 'Dependency review', when: 'Check new or changed dependencies and their licenses in a pull request.', limit: 'An unchanged dependency may acquire a new advisory after the merge.' },
      { option: 'Dependabot alerts', when: 'Watch known vulnerabilities in the repository’s dependency graph and investigate affected versions.', limit: 'An alert alone leaves the affected code in place. Review, test and deploy the fix.' },
      { option: 'Image assessment', when: 'Inspect the built image and keep evaluating registry contents as vulnerability information changes.', limit: 'It cannot establish that the application’s source handles untrusted input safely.' }
    ],
    sources: [
      { name: 'Run CodeQL inside a job container', url: 'https://docs.github.com/en/code-security/tutorials/customize-code-scanning/run-in-a-container' },
      { name: 'Advanced Security for Azure Repos', url: 'https://learn.microsoft.com/en-us/azure/devops/repos/security/configure-github-advanced-security-features?view=azure-devops' },
      { name: 'Connect GitHub organizations to Defender', url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/quickstart-onboard-github' },
      { name: 'GitHub Advanced Security and Defender integration', url: 'https://learn.microsoft.com/en-us/azure/defender-for-cloud/github-advanced-security-overview' }
    ],
    transfer: ['cp-codeql', 'cp-layer-control', 'cp-new-advisory', 'cp-registry-running', 'cp-multi-cloud']
  }
}
