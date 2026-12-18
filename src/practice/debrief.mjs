import {isAnswered,isRight,localDay} from '../engine.mjs'

export function reviewList(bank,result) {
  return result.items.flatMap((item,i)=>{
    const q=bank.byId[item.id]
    const right=isRight(q,item.selected)
    if(right&&!item.unsure&&!item.flagged) return []
    const label=[!right&&(isAnswered(q,item.selected)?'Missed':'Incomplete'),item.unsure&&'Unsure',item.flagged&&'Flagged']
      .filter(Boolean).join(' · ')
    return [{...item,number:i+1,right,label}]
  }).sort((a,b)=>Number(a.right)-Number(b.right))
}

// This is an explanation pass. It cannot change an attempt, score, due date,
// daily goal or recall count. Saving the cursor supports interrupted reviews.
export function finishDecision(bank,state,start,id,day=localDay()) {
  const result=state.history.find(h=>h.start===start)
  if(!result) return state
  const list=reviewList(bank,result)
  const index=result.reviewed||0
  if(list[index]?.id!==id) return state
  const reviewed=index+1
  const next={...state,history:state.history.map(h=>h===result?{...h,reviewed}:h)}
  if(reviewed===list.length&&result.mode==='mock'&&result.pathKey?.startsWith('mock:')) {
    const key=result.pathKey.replace('mock:','debrief:')
    next.studyLog={...state.studyLog,[key]:{day}}
  }
  return next
}
