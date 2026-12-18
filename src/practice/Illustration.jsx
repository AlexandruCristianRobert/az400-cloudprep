import React, {useState} from 'react'
import {createPortal} from 'react-dom'
import {Maximize2} from 'lucide-react'
import {Dialog} from '../shared'

const descriptions={
  harbor:'A blue gantry crane lifting a container over a cargo ship in a miniature harbor.',
  rail:'A white and teal passenger train on an elevated rail junction.',
  observatory:'A telescope and radio dish at a mountaintop observatory.',
  vault:'An open steel vault door protecting a server rack and gold bars.',
  power:'Two offshore turbines, a service boat and a floating substation.',
  launch:'A rocket at a launch tower with fuel tanks and a little vapor at its base.',
  factory:'Two industrial robot arms sorting packages on a branching conveyor.',
  airfield:'Two aircraft at an airport terminal with a control tower.',
  server:'A magnifying lens inspecting illuminated server racks.',
  depot:'An automated loading bay with a yellow van waiting for three packages.',
  circuit:'Two cars approaching the point where separate roads join a bridge.',
  access:'An access card above a security gate at a data center entrance.'
}

export function Illustration({scene,compact=false}) {
  const [open,show]=useState(false)
  const path='./practice/'+scene.id+'.webp'
  return <>
    <button className={compact?'link cp-preview-link':'cp-preview'} aria-label="Enlarge illustration"
      aria-haspopup="dialog" title="Enlarge illustration" onClick={()=>show(true)}>
      {compact?'Enlarge illustration':<img width="160" height="90" alt="" src={path}/>}
      <Maximize2 size={15}/>
    </button>
    {open&&createPortal(<Dialog title={scene.title} close={()=>show(false)}>
      <img className="cp-illustration" src={path} width="1024" height="576" alt={descriptions[scene.id]}/>
      {scene.brief&&<p>{scene.brief}</p>}
    </Dialog>,document.body)}
  </>
}
