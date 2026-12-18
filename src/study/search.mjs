import {workshops} from './workshop/catalog.mjs'
import {handoffs} from './course.mjs'
import labTargets from '../../study/labs.json' with {type:'json'}

// Include common exam terminology, even when a lesson title is plain English.
const terms={
  '1.1':'boards WIP kanban traceability projects AB#',
  '1.2':'DORA cycle lead time WIQL MTTR throughput CFR',
  '1.3':'webhook Teams wiki Mermaid OpenAPI release notes',
  '2.1':'CODEOWNERS squash branch policies protection merge queue ruleset',
  '2.2':'LFS reflog restore reset sparse clone detached HEAD cherry-pick',
  '3.1':'NuGet artifacts view promotion SemVer upstream package version feed',
  '3.2':'coverage results Cobertura TRX VSTest flaky tests thresholds',
  '3.3':'agent pool Runner jobs self-hosted hosted parallelism capacity github actions',
  '3.4':'Azure Pipelines workflow file YAML dependsOn conditions succeeded() always() trigger filter branches PR schedule rollback environment approvals checks stages template parameters output variables macro expressions runtime dependencies',
  '3.5':'canary blue green ring rollout rollback slots swap sticky A/B progressive delivery',
  '3.6':'slots deployment jobs rollback feature flags migration routeTraffic approvals lock',
  '3.7':'ARM DSC drift Terraform What-if Azure Policy environment',
  '3.8':'retention cache lease optimization classic YAML migration',
  '3.9':'Bicep loops modules existing resources batchSize parameters',
  '4.1':'PAT RBAC OAuth service principal managed identity access',
  '4.2':'Key Vault federation OIDC WIF token workload identity masking secrets',
  '4.3':'GHAS GitHub Advanced Security SAST CodeQL Dependabot dependency review scanning',
  '5.1':'Monitor Application Insights alert rules diagnostics log analytics availability',
  '5.2':'Kusto KQL requests dependencies traces sampling telemetry performance'
}
const workshopTerms={
  dependencies:'Azure Pipelines stages jobs parallel graph dependsOn fan in',
  conditions:'Azure Pipelines custom condition status succeeded failed always canceled branch rollback',
  triggers:'Azure Pipelines CI branch paths filter pull request PR',
  expressions:'Azure Pipelines parameter template runtime compile time variable macro',
  checks:'Azure Pipelines approvals checks resource owner protection deployment gate',
  actions:'GitHub Actions workflow needs dependencies',
  slots:'Azure App Service deployment slots swap sticky settings rollback warm-up',
  canary:'deployment progressive rollout canary traffic errors halt rollback'
}
const normalize=text=>text.toLowerCase().replace(/[-_/.()]/g,' ').replace(/\s+/g,' ').trim()
function matches(haystack,query) {
  const blob=normalize(haystack)
  return normalize(query).split(' ').every(token=>blob.includes(token))
}
export function findTopics(bank,query) {
  return bank.themes.filter(t=>{
    const l=bank.lessons[t.id]
    return matches([t.id,t.name,terms[t.id],handoffs[t.id],...Object.values(t.topics),bank.domains[t.domain-1].name,
      l.title,l.intro,l.trap,l.example.code,...l.steps.map(s=>s.title+' '+s.body),...labTargets[t.id].map(t=>t.title)].join(' '),query)
  })
}
export function findWorkshops(query) {
  if(!query.trim()) return []
  return workshops.filter(w=>matches(['YAML workshop',w.id,workshopTerms[w.id],w.title,w.description,w.task,w.before,w.after,...w.edits.map(e=>e.yaml)].join(' '),query))
}
