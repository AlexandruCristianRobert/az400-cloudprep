import React from 'react'

// The labels and values carry the full meaning without the decorative tracks.
function Timing({trace:{stages,time,expected},pass}) {
  const end=Math.max(...stages.map(stage=>stage.end))
  const offset=value=>value/end*100+'%'
  return <figure className="pw-visual pw-timing">
    <figcaption>Release timeline</figcaption>
    <div className="pw-timescale" aria-hidden="true">
      {Array.from({length:4},(_,i)=><span key={i}>{end*i/3}</span>)}
    </div>
    {stages.map(stage=><div className="pw-time" key={stage.name}>
      <span>{stage.name}<small>{stage.required?'Required':'Ignored'}</small></span>
      <span className="pw-track" aria-hidden="true">
        <span className={'pw-duration'+(stage.failed?' pw-failed-stage':'')} style={{width:offset(stage.end)}}/>
      </span>
      <span>{stage.end} min<small>{stage.failed?'Failed':'Passed'}</small></span>
    </div>)}
    {[['Release',time],['Target',expected]].map(([label,start])=>
      <div className="pw-time pw-milestone" key={label}>
        <span>{label}</span>
        <span className="pw-track" aria-hidden="true">
          {start!==null&&<span className="pw-point" style={{left:offset(start)}}/>}
        </span>
        <b className={label==='Target'?'':pass?'pw-good':'pw-bad'}>
          {start===null?'Blocked':start+' min'}
        </b>
      </div>
    )}
    {!pass&&<div className="pw-trace-note">
      {expected===null?'Release can start without both checks passing.':'Release starts '+(expected-time)+' minutes early.'}
    </div>}
  </figure>
}

function Rates({trace:{measured,candidate,inclusive}}) {
  const limit=Math.max(1.25,measured,candidate)
  return <figure className="pw-visual">
    <figcaption>Failure rate against the 1% limit</figcaption>
    {[['YAML',measured],['Candidate',candidate]].map(([label,rate])=>
      <div className="pw-time pw-rate" key={label}>
        <span>{label}</span>
        <span className="pw-track" aria-hidden="true">
          <span className="pw-duration" style={{width:rate/limit*100+'%'}}/>
          <span className="pw-boundary" style={{left:100/limit+'%'}}/>
        </span>
        <b>{rate}%</b>
      </div>
    )}
    <div className="pw-trace-note">YAML tests {measured}% {inclusive?'≤':'<'} 1%</div>
  </figure>
}

export function RunTrace({row:{trace,pass}}) {
  if(trace.kind==='timeline') return <Timing trace={trace} pass={pass}/>
  if(trace.kind==='rates') return <Rates trace={trace}/>
  return <figure className="pw-visual">
    <table>
      <caption>{trace.title}</caption>
      <thead><tr>{trace.headings.map(name=><th key={name} scope="col">{name}</th>)}</tr></thead>
      <tbody>{trace.rows.map(([heading,...cells],i)=><tr key={i}>
        <th scope="row">{heading}</th>
        {cells.map((cell,j)=><td key={j}>{cell}</td>)}
      </tr>)}</tbody>
    </table>
    <div className="pw-trace-note">{trace.conclusion}</div>
  </figure>
}
