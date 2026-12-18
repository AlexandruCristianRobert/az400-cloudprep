import React from 'react'
import {ArrowRight,Check,GitBranch,GitCommitHorizontal,Play,Plus,Undo2,X} from 'lucide-react'
import {lanes,inspectBoard,inspectBranch,roles,scopes,resources,blobAccess,inspectAccess} from './workflows.mjs'
import './workflows.css'

function Undo({items,action}) {
  return <button type="button" className="link" disabled={!items.length} onClick={()=>action(items.slice(0,-1))}>
    <Undo2 size={16}/>Undo last move
  </button>
}

export function Board({level,draft,edit,report}) {
  const {moves=[]}=draft
  const {cards,score,solved}=inspectBoard(level,moves)
  function advance(id) {
    const next=[...moves,id]
    const result=inspectBoard(level,next)
    if(result.error) return report(false,result.error)
    if(result.solved) return report(true,(level.points?'Delivered '+result.score+' points. ':'Both target items reached Done. ')+
      'Finishing downstream work freed capacity without raising a work-in-progress limit.',{moves:next})
    if(next.length===level.limit) return report(false,'No moves remain. Undo a move and focus on the most valuable path to Done.',{moves:next})
    edit({moves:next})
  }
  return <div className="sim-board">
    <div className="between wrap">
      <strong role="status">{moves.length} / {level.limit} moves{level.points?' · '+score+' / '+level.points+' points':''}</strong>
      <Undo items={moves} action={moves=>edit({moves})}/>
    </div>
    <div className="sim-columns">
      {lanes.map((lane,index)=>{
        const list=cards.filter(c=>c.lane===index)
        const cap=level.capacity[index]
        return <section key={lane}>
          <div className="between">
            <h3>{lane}</h3>
            <span className={cap&&list.length>=cap?'full':''}>{list.length}{cap?' / '+cap:''}</span>
          </div>
          {list.map(card=><div key={card.id} className="sim-ticket">
            <small>#{card.id}{level.required?.includes(card.id)?' · Target':''}{card.points?' · '+card.points+' pts':''}</small>
            <strong>{card.name}</strong>
            {card.blocked&&<small className="sim-alert">Blocked</small>}
            {card.needs&&!cards.some(c=>c.id===card.needs&&c.lane===3)&&<small>Needs #{card.needs}</small>}
            {index===3?<div className="row"><Check size={16}/>Complete</div>:
              <button className="link" disabled={solved} aria-label={(card.blocked?'Unblock':'Move')+' #'+card.id} onClick={()=>advance(card.id)}>
                {card.blocked?'Unblock':<>To {lanes[index+1]}<ArrowRight size={14}/></>}
              </button>}
          </div>)}
        </section>
      })}
    </div>
    <small>One move advances one card by one column or removes a blocker. This team agrees to stop at the column limits. Azure Boards highlights a breach and lets the team decide how to respond.</small>
  </div>
}

function CommitTrack({name,commits}) {
  return <div className="sim-track-log">
    <h3 className="row"><GitBranch size={16}/>{name}{name==='release'?' · HEAD':''}</h3>
    <ol>{commits.map(c=><li key={c.id}>
      <GitCommitHorizontal size={22} aria-hidden="true"/>
      <div><small>{c.id}{c.from?' · from '+c.from:''}</small>
        <strong>{c.name}</strong>
        {c.needs&&<small>Requires {c.needs}</small>}
      </div>
    </li>)}</ol>
  </div>
}
export function Branch({level,draft,edit,report}) {
  const {commands=[],source=''}=draft
  const {history,patches,solved}=inspectBranch(level,commands)
  const suggestions=[...level.main.map(c=>'git cherry-pick '+c.id),...level.release.map(c=>'git revert '+c.id),'git merge main']
  function run(event) {
    event.preventDefault()
    const steps=[...commands,source.trim()]
    const result=inspectBranch(level,steps)
    if(result.error) return report(false,result.error)
    const next={commands:steps,source:''}
    if(result.solved) return report(true,source.includes('revert')?
      'A new commit undoes the regression while the audit fix and shared history remain intact.':
      'Each selected change is copied to a new release commit. Unrelated work stays on main.',next)
    if(result.extra.length||steps.length===level.limit) return report(false,result.extra.length?
      'Release still contains '+result.extra.map(c=>c.name).join(' and ')+'. Check the branch contents and undo the last move if needed.':
      'The required changes are incomplete. Review the selected commit IDs and undo the last move.',next)
    edit(next)
  }
  return <>
    <div className="sim-grid sim-git">
      <section className="sim-output">
        <h3>History since the common base</h3>
        <div className="sim-branches">
          <CommitTrack name="main" commits={level.main}/>
          <CommitTrack name="release" commits={history}/>
        </div>
        <p aria-live="polite"><strong>Effective changes on release</strong><br/>{patches.map(c=>c.name).join(' · ')||'None'}</p>
      </section>
      <form className="sim-controls" onSubmit={run}>
        <div className="between wrap"><h3>{commands.length} / {level.limit} new commits</h3>
          <Undo items={commands} action={steps=>edit({commands:steps})}/>
        </div>
        <label>Git command
          <input type="text" autoComplete="off" autoCapitalize="none" spellCheck="false" maxLength="90"
            value={source} disabled={solved} placeholder="git …" onChange={event=>edit({commands,source:event.target.value})}/>
        </label>
        <div className="sim-suggestions">
          {suggestions.map(value=><button type="button" disabled={solved} key={value} onClick={()=>edit({commands,source:value})}>{value}</button>)}
        </div>
        <button className="primary" type="submit" disabled={solved||!source.trim()}><Play size={16}/>Run command</button>
        {!!commands.length&&<pre>{commands.map(c=>'$ '+c).join('\n')}</pre>}
        <small>Choose a command or type one from the list. This local model assumes a clean working tree and no merge conflicts. Undo rewinds the exercise. Your repository stays untouched.</small>
      </form>
    </div>
  </>
}

const nameOf=(entries,id)=>entries.find(row=>row.id===id).name
const accessLabels=['No access','Read','Read, write, delete']
export function Access({level,draft,edit,report}) {
  const {grants=level.start,role='reader',scope='all'}=draft
  const update=patch=>edit({grants,role,scope,...patch})
  const same=grants.some(g=>g.scope===scope&&g.role===role)
  function check() {
    const reason=inspectAccess(level,grants)
    report(!reason,reason||'The identity can perform every required data operation. New containers also inherit the intended permissions.')
  }
  return <>
    <div className="sim-grid sim-permissions">
      <section className="sim-controls">
        <h3>Managed identity · {level.identity}</h3>
        <label>Azure role<select value={role} onChange={e=>update({role:e.target.value})}>
          {roles.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
        </select></label>
        <label>Scope<select value={scope} onChange={e=>update({scope:e.target.value})}>
          {scopes.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select></label>
        <button className="secondary" disabled={same} onClick={()=>update({grants:[...grants,{role,scope}]})}><Plus size={16}/>{same?'Already assigned':'Add assignment'}</button>
        <div className="sim-grants">
          <h3>Assignments · {grants.length} / {level.limit}</h3>
          {grants.map(grant=><div className="between" key={grant.role+grant.scope}>
            <span>{nameOf(roles,grant.role)}<small>{nameOf(scopes,grant.scope)}</small></span>
            <button className="icon" aria-label={'Remove '+grant.role+' at '+grant.scope} onClick={()=>update({grants:grants.filter(g=>g!==grant)})}><X size={17}/></button>
          </div>)}
          {!grants.length&&<small>No roles assigned.</small>}
        </div>
      </section>
      <section className="sim-output">
        <h3>Effective blob access</h3>
        <div aria-live="polite" className="sim-rights">
          {resources.map(resource=>{
            const granted=blobAccess(grants,resource.id)
            const account=scopes.find(s=>s.id===resource.parent)
            return <div key={resource.id}>
              <span><small>{account.parent==='live'?'rg-live':'rg-dev'} / {account.id}</small>
                <strong>{resource.id}</strong></span>
              <span className={'sim-grant grant-'+granted}>{accessLabels[granted]}</span>
            </div>
          })}
        </div>
        <p>Assignments combine. Each scope includes its descendants. This simulation tracks data access to blobs through Microsoft Entra ID. Management Reader can view resource properties.</p>
      </section>
    </div>
    <button className="primary" onClick={check}><Check size={16}/>Check access</button>
  </>
}
