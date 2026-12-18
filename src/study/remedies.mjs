import {workshops} from './workshop/catalog.mjs'
import targets from '../../study/labs.json' with {type:'json'}
import {handoffs,labUrl} from './course.mjs'

// Match the failed decision to an activity that exercises the same constraint.
export const routes=[
  ['dependencies','join depends-empty dock-join'],
  ['conditions','branch-only condition-regression'],
  ['triggers','path-filter pr-trigger trigger-case'],
  ['expressions','expression-time runtime-structure'],
  ['checks','dock-approve'],
  ['actions','actions-dep'],
  ['canary','canary-errors traffic-mixture dock-canary'],
  ['slots','slot-settings swap-order swap-back'],
  ['3.4:2','output-job stage-result'],
  ['3.4:3','reuse'],
  ['3.1:0','promote republish upstream feed-sources'],
  ['3.1:1','packages-scope'],
  ['3.1:2','version-race calver'],
  ['3.2:0','failed-tests lost-results result-merge test-publish-pair publish-condition dock-report no-test-file'],
  ['3.2:1','coverage-empty coverage-gate coverage-delta coverage-file'],
  ['3.3:0','github-app'],
  ['3.3:1','private-agent runner-maintenance new-machine'],
  ['3.3:2','job-slots parallel-price pool-capacity'],
  ['3.5:0','preview-blocker'],
  ['3.5:1','canary-phases rolling canary-quantity increment-scope'],
  ['3.5:2','regional-health dock-retry'],
  ['3.6:0','deployment-job lifecycle'],
  ['3.6:1','image-digest'],
  ['3.6:2','expand migration-retry'],
  ['3.6:3','environment-review ordered-releases protected-input'],
  ['3.7:0','wind-preview wind-pipeline preview-order'],
  ['3.7:1','guest-policy wind-os'],
  ['3.7:2','catalog-source catalog'],
  ['3.8:1','retain-evidence retention-window retention-target'],
  ['3.8:2','classic'],
  ['3.9:0','wind-storage existing other-group lookup-group'],
  ['3.9:1','wind-module mod-out module-choice batch-math'],
  ['2.1:0','reset-vote author-vote validation policy-combination'],
  ['2.1:1','owners merge-group multi-owner protection'],
  ['2.2:0','lost-ref restore-path restore-index unstage'],
  ['1.2:0','flow-delay flow-scatter cfd-band'],
  ['1.2:1','team-query iteration'],
  ['1.3:1','hook-delay hook-service hook-repeat'],
  ['1.3:2','diagram diagram-dependency'],
  ['4.1:0','connection authorize'],
  ['4.1:1','installation token-narrow'],
  ['4.2:1','trust-match oidc-permission trust-split exchange'],
  ['4.2:2','mask structured-mask env-map logging'],
  ['4.3:0','image-scan registry-running'],
  ['4.3:2','multi-cloud'],
  ['5.2:0','trace-join trace-critical dependency-join'],
  ['5.2:1','kql-group kql-order aggregate-filter kql-pairs bucket']
]
const index=new Map(routes.flatMap(([path,keys])=>keys.split(' ').map(k=>['cp-'+k,path])))

export function remedy(question) {
  const match=index.get(question.id)
  if(match?.includes(':')){
    const [theme,n]=match.split(':')
    const lab=targets[theme][Number(n)]
    return {href:labUrl(lab),title:lab.title,label:'Hands-on lab'}
  }
  const w=workshops.find(item=>item.id===match)
  if(w) return {href:'#/study/workshop/'+w.id,title:w.title,label:'Workshop'}
  return {href:'#/study/'+question.th,title:handoffs[question.th],label:'Lesson'}
}
